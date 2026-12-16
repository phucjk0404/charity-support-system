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
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * ListSupportRequestsController — Application::BeneficiaryActivities (UC 2.11: Xem DS đăng ký nhận hỗ trợ).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class ListSupportRequestsController {

    private final SupportDB supportDB;
    private final CampaignDB campaignDB;
    private final UserDB userDB;

    @GetMapping("/requests/my")
    @PreAuthorize("hasRole('BENEFICIARY')")
    @Transactional(readOnly = true)
    public ApiResponse<List<SupportRequestViewDTO>> mySupportRequests(Authentication auth) {
        List<SupportRequestViewDTO> list = supportDB.getRequestsByBeneficiary(auth.getName()).stream()
                .map(this::toViewDTO)
                .toList();
        return ApiResponse.ok(list);
    }

    @GetMapping("/requests/{requestId}")
    @PreAuthorize("hasAnyRole('BENEFICIARY','ADMIN')")
    @Transactional(readOnly = true)
    public ApiResponse<SupportRequestViewDTO> getSupportRequestDetail(
            Authentication auth,
            @PathVariable String requestId
    ) {
        SupportRequest request = supportDB.getRequestById(requestId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ đề nghị hỗ trợ."));
        boolean isAdmin = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);
        if (!isAdmin && !auth.getName().equals(request.getBeneficiaryId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền xem hồ sơ hỗ trợ của người khác (403 Forbidden).");
        }
        return ApiResponse.ok(toViewDTO(request));
    }

    private SupportRequestViewDTO toViewDTO(SupportRequest req) {
        Optional<Campaign> campaign = campaignDB.getCampaignById(req.getCampaignId());
        Optional<Account> account = userDB.getAccountById(req.getBeneficiaryId());
        Optional<Beneficiary> beneficiary = userDB.getBeneficiaryById(req.getBeneficiaryId());

        return SupportRequestViewDTO.builder()
                .requestId(req.getRequestId())
                .campaignId(req.getCampaignId())
                .campaignName(campaign.map(Campaign::getCampaignName).orElse(req.getCampaignId()))
                .campaignStatus(campaign.map(Campaign::getStatus).orElse(null))
                .beneficiaryId(req.getBeneficiaryId())
                .beneficiaryName(account.map(Account::getFullName).orElse(req.getBeneficiaryId()))
                .beneficiaryAddress(beneficiary.map(Beneficiary::getAddress).orElse(""))
                .circumstanceDetail(req.getCircumstanceDetail())
                .evidenceDocumentUrl(req.getEvidenceDocumentUrl())
                .requestedAmount(req.getRequestedAmount())
                .submittedAt(req.getSubmittedAt())
                .reviewStatus(req.getReviewStatus())
                .reviewedAt(req.getReviewedAt())
                .reviewedBy(req.getReviewedBy())
                .rejectionReason(req.getRejectionReason())
                .version(req.getVersion())
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SupportRequestViewDTO {
        private String requestId;
        private String campaignId;
        private String campaignName;
        private String campaignStatus;
        private String beneficiaryId;
        private String beneficiaryName;
        private String beneficiaryAddress;
        private String circumstanceDetail;
        private String evidenceDocumentUrl;
        private BigDecimal requestedAmount;
        private LocalDateTime submittedAt;
        private String reviewStatus;
        private LocalDateTime reviewedAt;
        private String reviewedBy;
        private String rejectionReason;
        private Integer version;
    }
}
