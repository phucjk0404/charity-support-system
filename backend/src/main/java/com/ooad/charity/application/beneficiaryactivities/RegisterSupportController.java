package com.ooad.charity.application.beneficiaryactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.SupportDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.utilities.FileValidationHelper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * RegisterSupportController — Application::BeneficiaryActivities (UC 2.10: Đăng ký nhận hỗ trợ).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class RegisterSupportController {

    private final SupportDB supportDB;
    private final CampaignDB campaignDB;
    private final UserDB userDB;
    private final FileValidationHelper fileValidationHelper;

    @PostMapping("/requests")
    @PreAuthorize("hasRole('BENEFICIARY')")
    @Transactional
    public ApiResponse<SupportRequest> submitRequest(
            Authentication auth,
            @Valid @RequestBody SubmitSupportRequest req
    ) {
        Campaign campaign = campaignDB.getCampaignById(req.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        if (!"OPEN".equalsIgnoreCase(campaign.getStatus()) || !campaign.isAcceptingSupportRequests()) {
            throw new BusinessException("Chiến dịch hiện không tiếp nhận hồ sơ hỗ trợ.");
        }
        if (supportDB.hasExistingRequest(auth.getName(), campaign.getCampaignId())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Bạn đã gửi hồ sơ đăng ký nhận hỗ trợ cho chiến dịch này trước đó.");
        }
        if (req.getEvidenceDocumentUrl() != null && !req.getEvidenceDocumentUrl().isBlank()) {
            fileValidationHelper.validateEvidenceReference(req.getEvidenceDocumentUrl());
        }
        userDB.ensureBeneficiaryProfile(auth.getName());

        SupportRequest entity = SupportRequest.builder()
                .requestId("SREQ-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .campaignId(campaign.getCampaignId())
                .beneficiaryId(auth.getName())
                .circumstanceDetail(req.getCircumstanceDetail())
                .evidenceDocumentUrl(req.getEvidenceDocumentUrl())
                .requestedAmount(req.getRequestedAmount())
                .reviewStatus("PENDING")
                .submittedAt(LocalDateTime.now())
                .build();

        return ApiResponse.ok("Gửi hồ sơ đề nghị hỗ trợ thành công.", supportDB.saveRequest(entity));
    }

    @Data
    public static class SubmitSupportRequest {
        @NotBlank
        private String campaignId;
        @NotBlank
        private String circumstanceDetail;
        private String evidenceDocumentUrl;
        @NotNull
        @DecimalMin("10000")
        private BigDecimal requestedAmount;
    }
}
