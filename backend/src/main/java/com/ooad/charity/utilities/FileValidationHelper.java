package com.ooad.charity.utilities;

import com.ooad.charity.common.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Set;

/**
 * FileValidationHelper — Business Services::Utilities.
 * Đáp ứng AS01 Supplementary Specification Mục 7.2.1: kiểm tra định dạng tệp hợp lệ (ảnh/PDF),
 * giới hạn dung lượng (<= 5 MB) và xác thực đường dẫn tài liệu minh chứng hoàn cảnh.
 */
@Component
public class FileValidationHelper {

    public static final long MAX_EVIDENCE_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("jpg", "jpeg", "png", "webp", "pdf");

    public void validateEvidenceReference(String fileNameOrUrl) {
        if (fileNameOrUrl == null || fileNameOrUrl.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Vui lòng cung cấp đường dẫn hoặc tệp minh chứng hợp lệ.");
        }
        String trimmed = fileNameOrUrl.trim();
        if (trimmed.contains("..") || trimmed.contains("\0") || trimmed.contains("\\")) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Đường dẫn tệp minh chứng không hợp lệ hoặc không an toàn.");
        }

        // Bỏ query string nếu là URL
        String cleanPath = trimmed.split("[?#]")[0];
        int lastDot = cleanPath.lastIndexOf('.');
        if (lastDot < 0 || lastDot == cleanPath.length() - 1) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Tệp minh chứng phải có phần mở rộng hợp lệ (JPG, JPEG, PNG, WEBP hoặc PDF).");
        }
        String ext = cleanPath.substring(lastDot + 1).toLowerCase(Locale.ROOT);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Định dạng tệp minh chứng không được hỗ trợ (." + ext + "). Chỉ chấp nhận ảnh (JPG, PNG, WEBP) hoặc PDF.");
        }
    }

    public void validateEvidenceFile(String originalFilename, long sizeBytes) {
        validateEvidenceReference(originalFilename);
        if (sizeBytes <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Tệp minh chứng rỗng, không thể tải lên.");
        }
        if (sizeBytes > MAX_EVIDENCE_SIZE_BYTES) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Dung lượng tệp minh chứng vượt quá giới hạn cho phép (tối đa 5 MB).");
        }
    }
}
