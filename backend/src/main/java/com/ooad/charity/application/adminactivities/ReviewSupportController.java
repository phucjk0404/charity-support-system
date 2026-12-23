package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Beneficiary;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.persistence.SupportDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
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
 * ReviewSupportController — Application::AdminActivities (UC 2.14: Duyệt hồ sơ người thụ hưởng).
 * Sở hữu: Mảng 5 (kích hoạt UC 2.19 qua NotifyReviewResultController.notifySupportReviewResult).
 */
@RestController
@RequestMapping("/api/admin/support-requests")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ReviewSupportController {

    private final SupportDB supportDB;
    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;
    private final UserDB userDB;
    private final NotifyReviewResultController notifyReviewResultController;
    private final AuditLogger auditLogger;

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<List<AdminSupportRequestDTO>> listByStatus(
            @RequestParam(required = false, defaultValue = "ALL") String status
    ) {
        List<AdminSupportRequestDTO> result = supportDB.getRequestsByStatus(status).stream()
                .map(this::toAdminDTO)
                .toList();
        return ApiResponse.ok(result);
    }

    @GetMapping("/pending")
    @Transactional(readOnly = true)
    public ApiResponse<List<AdminSupportRequestDTO>> listPending() {
        List<AdminSupportRequestDTO> result = supportDB.getPendingRequests().stream()
                .map(this::toAdminDTO)
                .toList();
        return ApiResponse.ok(result);
    }

    @GetMapping("/{requestId}")
    @Transactional(readOnly = true)
    public ApiResponse<AdminSupportRequestDTO> getRequestDetail(@PathVariable String requestId) {
        SupportRequest entity = supportDB.getRequestById(requestId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ hỗ trợ."));
        return ApiResponse.ok(toAdminDTO(entity));
    }

    @PostMapping("/{requestId}/review")
    @Transactional
    public ApiResponse<AdminSupportRequestDTO> reviewSupportRequest(
            Authentication auth,
            @PathVariable String requestId,
            @RequestBody ReviewSupportDecision req
    ) {
        SupportRequest entity = supportDB.getRequestById(requestId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ hỗ trợ."));
        if (req.getVersion() != null && !req.getVersion().equals(entity.getVersion())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Hồ sơ hỗ trợ vừa được thẩm định bởi phiên khác. Vui lòng tải lại danh sách.");
        }
        if (!"PENDING".equalsIgnoreCase(entity.getReviewStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Hồ sơ hỗ trợ đã được xét duyệt trước đó.");
        }
        if (!req.isApprove() && (req.getRejectionReason() == null || req.getRejectionReason().isBlank())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Khi từ chối hồ sơ người thụ hưởng bắt buộc phải nhập lý do từ chối.");
        }

        Campaign campaign = campaignDB.getCampaignById(entity.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch tương ứng."));
        if (req.isApprove() && !"OPEN".equalsIgnoreCase(campaign.getStatus())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Không thể phê duyệt hồ sơ hỗ trợ cho chiến dịch đã đóng hoặc hoàn thành.");
        }
        if (req.isApprove()) {
            BigDecimal collected = campaign.getCollectedAmount() != null ? campaign.getCollectedAmount() : BigDecimal.ZERO;
            BigDecimal alreadySpent = financeDB.sumExpensesByCampaign(campaign.getCampaignId());
            BigDecimal availableBalance = collected.subtract(alreadySpent);
            if (entity.getRequestedAmount().compareTo(availableBalance) > 0) {
                throw new BusinessException(HttpStatus.BAD_REQUEST,
                        "Mức hỗ trợ đề nghị vượt quá số dư khả dụng còn lại của chiến dịch.");
            }
        }

        LocalDateTime now = LocalDateTime.now();
        entity.setReviewedAt(now);
        entity.setReviewedBy(auth.getName());

        if (req.isApprove()) {
            entity.setReviewStatus("APPROVED");
            SupportReceipt savedReceipt = supportDB.saveReceipt(SupportReceipt.builder()
                    .receiptId("SRCP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                    .requestId(entity.getRequestId())
                    .beneficiaryId(entity.getBeneficiaryId())
                    .campaignId(entity.getCampaignId())
                    .supportAmount(entity.getRequestedAmount())
                    .receivedAt(now)
                    .supportNote(req.getSupportNote() != null && !req.getSupportNote().isBlank()
                            ? req.getSupportNote().trim()
                            : "Đã phê duyệt giải ngân từ quỹ chiến dịch.")
                    .build());

            // Hạch toán tự động khoản chi giải ngân hỗ trợ gắn khóa ngoại receiptId (khớp Database Design)
            financeDB.saveExpense(Expense.builder()
                    .expenseId("EXP-SUP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                    .campaignId(entity.getCampaignId())
                    .recordedBy(auth.getName())
                    .receiptId(savedReceipt.getReceiptId())
                    .amount(savedReceipt.getSupportAmount())
                    .purpose("Giải ngân hỗ trợ hồ sơ " + entity.getRequestId() + " (" + savedReceipt.getReceiptId() + ")")
                    .recordedAt(now)
                    .build());
        } else {
            entity.setReviewStatus("REJECTED");
            entity.setRejectionReason(req.getRejectionReason().trim());
        }

        SupportRequest saved = supportDB.saveRequest(entity);
        String campaignName = campaign.getCampaignName();

        auditLogger.log(auth.getName(),
                req.isApprove() ? "APPROVE_SUPPORT_REQUEST" : "REJECT_SUPPORT_REQUEST",
                saved.getRequestId(),
                req.isApprove() ? "amount=" + saved.getRequestedAmount() : "reason=" + saved.getRejectionReason());

        // Phát thông báo bất đồng bộ (UC 2.19) sau khi giao dịch commit
        notifyReviewResultController.notifySupportReviewResult(
                saved.getBeneficiaryId(),
                campaignName,
                req.isApprove(),
                saved.getRejectionReason()
        );

        return ApiResponse.ok("Đã lưu kết quả thẩm định hồ sơ.", toAdminDTO(saved));
    }

    private AdminSupportRequestDTO toAdminDTO(SupportRequest req) {
        Optional<Campaign> campaign = campaignDB.getCampaignById(req.getCampaignId());
        Optional<Account> account = userDB.getAccountById(req.getBeneficiaryId());
        Optional<Beneficiary> beneficiary = userDB.getBeneficiaryById(req.getBeneficiaryId());

        return AdminSupportRequestDTO.builder()
                .requestId(req.getRequestId())
                .campaignId(req.getCampaignId())
                .campaignName(campaign.map(Campaign::getCampaignName).orElse(req.getCampaignId()))
                .campaignStatus(campaign.map(Campaign::getStatus).orElse(null))
                .campaignCollectedAmount(campaign.map(Campaign::getCollectedAmount).orElse(null))
                .beneficiaryId(req.getBeneficiaryId())
                .beneficiaryName(account.map(Account::getFullName).orElse(req.getBeneficiaryId()))
                .beneficiaryEmail(account.map(Account::getEmail).orElse(null))
                .beneficiaryPhone(account.map(Account::getPhoneNumber).orElse(null))
                .beneficiaryAddress(beneficiary.map(Beneficiary::getAddress).orElse(""))
                .circumstanceSummary(beneficiary.map(Beneficiary::getCircumstanceSummary).orElse(null))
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
    public static class ReviewSupportDecision {
        private boolean approve;
        private String rejectionReason;
        private String supportNote;
        private Integer version;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AdminSupportRequestDTO {
        private String requestId;
        private String campaignId;
        private String campaignName;
        private String campaignStatus;
        private BigDecimal campaignCollectedAmount;
        private String beneficiaryId;
        private String beneficiaryName;
        private String beneficiaryEmail;
        private String beneficiaryPhone;
        private String beneficiaryAddress;
        private String circumstanceSummary;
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
