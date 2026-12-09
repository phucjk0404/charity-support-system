package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.persistence.SupportDB;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * ReviewSupportController — Application::AdminActivities (UC 2.14: Duyệt hồ sơ người thụ hưởng).
 * Sở hữu: Mảng 5 (gọi NotificationQueue của Mảng 4 qua interface có sẵn từ Phase 0).
 */
@RestController
@RequestMapping("/api/admin/support-requests")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ReviewSupportController {

    private final SupportDB supportDB;
    private final NotificationQueue notificationQueue;

    @GetMapping("/pending")
    public ApiResponse<List<SupportRequest>> listPending() {
        return ApiResponse.ok(supportDB.getPendingRequests());
    }

    @PostMapping("/{requestId}/review")
    @Transactional
    public ApiResponse<SupportRequest> reviewSupportRequest(
            Authentication auth,
            @PathVariable String requestId,
            @RequestBody ReviewSupportDecision req
    ) {
        SupportRequest entity = supportDB.getRequestById(requestId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ hỗ trợ."));
        if (!"PENDING".equalsIgnoreCase(entity.getReviewStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Hồ sơ hỗ trợ đã được xét duyệt trước đó.");
        }

        LocalDateTime now = LocalDateTime.now();
        entity.setReviewedAt(now);
        entity.setReviewedBy(auth.getName());

        if (req.isApprove()) {
            entity.setReviewStatus("APPROVED");
            supportDB.saveReceipt(SupportReceipt.builder()
                    .receiptId("SRCP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                    .requestId(entity.getRequestId())
                    .campaignId(entity.getCampaignId())
                    .supportAmount(entity.getRequestedAmount())
                    .receivedAt(now)
                    .supportNote("Đã phê duyệt giải ngân từ quỹ chiến dịch.")
                    .build());
        } else {
            entity.setReviewStatus("REJECTED");
            entity.setRejectionReason(req.getRejectionReason());
        }

        SupportRequest saved = supportDB.saveRequest(entity);

        // Phát thông báo bất đồng bộ (UC 2.19)
        notificationQueue.enqueueReviewResult(
                saved.getBeneficiaryId(),
                req.isApprove() ? "Hồ sơ hỗ trợ đã được phê duyệt" : "Hồ sơ hỗ trợ chưa được phê duyệt",
                req.isApprove()
                        ? "Hồ sơ " + saved.getRequestId() + " đã được duyệt hỗ trợ."
                        : "Hồ sơ " + saved.getRequestId() + " bị từ chối. Lý do: " + req.getRejectionReason()
        );

        return ApiResponse.ok("Đã lưu kết quả thẩm định hồ sơ.", saved);
    }

    @Data
    public static class ReviewSupportDecision {
        private boolean approve;
        private String rejectionReason;
    }
}
