package com.ooad.charity.application.beneficiaryactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Beneficiary;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.SupportDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.utilities.FileValidationHelper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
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
    private final AuditLogger auditLogger;

    /**
     * UC 2.10: Danh sách chiến dịch đang mở tiếp nhận hồ sơ hỗ trợ (OPEN && acceptingSupportRequests).
     */
    @GetMapping("/campaigns/open")
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    public ApiResponse<List<Campaign>> listOpenSupportCampaigns() {
        return ApiResponse.ok(campaignDB.getOpenSupportCampaigns());
    }

    @PostMapping("/requests")
    @PreAuthorize("hasRole('BENEFICIARY')")
    @Transactional
    public ApiResponse<SubmittedSupportDTO> submitRequest(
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
        if (req.getCircumstanceDetail() == null || req.getCircumstanceDetail().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Vui lòng mô tả chi tiết hoàn cảnh khó khăn.");
        }
        if (req.getEvidenceDocumentUrl() != null && !req.getEvidenceDocumentUrl().isBlank()) {
            fileValidationHelper.validateEvidenceReference(req.getEvidenceDocumentUrl());
        }

        Beneficiary beneficiary = userDB.ensureBeneficiaryProfile(auth.getName());
        if (req.getAddress() != null && !req.getAddress().isBlank()) {
            beneficiary.setAddress(req.getAddress().trim());
            userDB.saveBeneficiary(beneficiary);
        }

        SupportRequest entity = SupportRequest.builder()
                .requestId("SREQ-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .campaignId(campaign.getCampaignId())
                .beneficiaryId(auth.getName())
                .circumstanceDetail(req.getCircumstanceDetail().trim())
                .evidenceDocumentUrl(req.getEvidenceDocumentUrl() != null ? req.getEvidenceDocumentUrl().trim() : null)
                .requestedAmount(req.getRequestedAmount())
                .reviewStatus("PENDING")
                .submittedAt(LocalDateTime.now())
                .build();

        SupportRequest saved = supportDB.saveRequest(entity);
        auditLogger.log(auth.getName(), "SUBMIT_SUPPORT_REQUEST", saved.getRequestId(),
                "campaign=" + campaign.getCampaignId() + ", amount=" + saved.getRequestedAmount());

        Optional<Account> account = userDB.getAccountById(auth.getName());
        SubmittedSupportDTO dto = SubmittedSupportDTO.builder()
                .requestId(saved.getRequestId())
                .campaignId(saved.getCampaignId())
                .campaignName(campaign.getCampaignName())
                .beneficiaryId(saved.getBeneficiaryId())
                .beneficiaryName(account.map(Account::getFullName).orElse(saved.getBeneficiaryId()))
                .beneficiaryAddress(beneficiary.getAddress())
                .circumstanceDetail(saved.getCircumstanceDetail())
                .evidenceDocumentUrl(saved.getEvidenceDocumentUrl())
                .requestedAmount(saved.getRequestedAmount())
                .reviewStatus(saved.getReviewStatus())
                .submittedAt(saved.getSubmittedAt())
                .version(saved.getVersion())
                .build();

        return ApiResponse.ok("Gửi hồ sơ đề nghị hỗ trợ thành công.", dto);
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
        private String address;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SubmittedSupportDTO {
        private String requestId;
        private String campaignId;
        private String campaignName;
        private String beneficiaryId;
        private String beneficiaryName;
        private String beneficiaryAddress;
        private String circumstanceDetail;
        private String evidenceDocumentUrl;
        private BigDecimal requestedAmount;
        private String reviewStatus;
        private LocalDateTime submittedAt;
        private Integer version;
    }
}
