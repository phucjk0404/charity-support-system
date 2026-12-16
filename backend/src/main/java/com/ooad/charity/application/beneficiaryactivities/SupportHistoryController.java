package com.ooad.charity.application.beneficiaryactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.domain.user.Account;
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
import java.util.Set;
import java.util.stream.Collectors;

/**
 * SupportHistoryController — Application::BeneficiaryActivities (UC 2.12: Xem lịch sử nhận hỗ trợ).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class SupportHistoryController {

    private final SupportDB supportDB;
    private final CampaignDB campaignDB;
    private final UserDB userDB;

    @GetMapping("/history/my")
    @PreAuthorize("hasRole('BENEFICIARY')")
    @Transactional(readOnly = true)
    public ApiResponse<List<SupportReceiptViewDTO>> mySupportHistory(Authentication auth) {
        // AS01 Mục 3.12.3: chỉ hiển thị chứng từ hỗ trợ thuộc các hồ sơ đã được Quản trị viên duyệt (APPROVED)
        Set<String> approvedRequestIds = supportDB.getRequestsByBeneficiary(auth.getName()).stream()
                .filter(r -> "APPROVED".equalsIgnoreCase(r.getReviewStatus()))
                .map(SupportRequest::getRequestId)
                .collect(Collectors.toSet());
        List<SupportReceiptViewDTO> receipts = supportDB.getReceiptsByBeneficiary(auth.getName()).stream()
                .filter(r -> approvedRequestIds.contains(r.getRequestId()))
                .map(this::toReceiptDTO)
                .toList();
        return ApiResponse.ok(receipts);
    }

    @GetMapping("/history/{receiptId}")
    @PreAuthorize("hasAnyRole('BENEFICIARY','ADMIN','ACCOUNTANT')")
    @Transactional(readOnly = true)
    public ApiResponse<SupportReceiptViewDTO> getReceiptDetail(
            Authentication auth,
            @PathVariable String receiptId
    ) {
        SupportReceipt receipt = supportDB.getReceiptById(receiptId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chứng từ nhận hỗ trợ."));
        boolean privileged = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> "ROLE_ADMIN".equals(a) || "ROLE_ACCOUNTANT".equals(a));
        if (!privileged && !auth.getName().equals(receipt.getBeneficiaryId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền xem chứng từ nhận hỗ trợ của người khác (403 Forbidden).");
        }
        return ApiResponse.ok(toReceiptDTO(receipt));
    }

    private SupportReceiptViewDTO toReceiptDTO(SupportReceipt receipt) {
        Optional<Campaign> campaign = campaignDB.getCampaignById(receipt.getCampaignId());
        Optional<Account> beneficiaryAcc = userDB.getAccountById(receipt.getBeneficiaryId());
        Optional<SupportRequest> request = supportDB.getRequestById(receipt.getRequestId());

        return SupportReceiptViewDTO.builder()
                .receiptId(receipt.getReceiptId())
                .requestId(receipt.getRequestId())
                .campaignId(receipt.getCampaignId())
                .campaignName(campaign.map(Campaign::getCampaignName).orElse(receipt.getCampaignId()))
                .beneficiaryId(receipt.getBeneficiaryId())
                .beneficiaryName(beneficiaryAcc.map(Account::getFullName).orElse(receipt.getBeneficiaryId()))
                .supportAmount(receipt.getSupportAmount())
                .receivedAt(receipt.getReceivedAt())
                .supportNote(receipt.getSupportNote())
                .circumstanceDetail(request.map(SupportRequest::getCircumstanceDetail).orElse(null))
                .reviewedBy(request.map(SupportRequest::getReviewedBy).orElse(null))
                .reviewedAt(request.map(SupportRequest::getReviewedAt).orElse(null))
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SupportReceiptViewDTO {
        private String receiptId;
        private String requestId;
        private String campaignId;
        private String campaignName;
        private String beneficiaryId;
        private String beneficiaryName;
        private BigDecimal supportAmount;
        private LocalDateTime receivedAt;
        private String supportNote;
        private String circumstanceDetail;
        private String reviewedBy;
        private LocalDateTime reviewedAt;
    }
}
