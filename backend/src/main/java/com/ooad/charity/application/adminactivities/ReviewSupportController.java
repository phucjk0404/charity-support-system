package com.ooad.charity.application.adminactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.SupportDB;
import com.ooad.charity.security.AuditLogger;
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
 * Sở hữu: Mảng 5 (kích hoạt UC 2.19 qua NotifyReviewResultController.notifySupportReviewResult).
 */
@RestController
@RequestMapping("/api/admin/support-requests")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ReviewSupportController {

    private final SupportDB supportDB;
    private final CampaignDB campaignDB;
    private final NotifyReviewResultController notifyReviewResultController;
    private final AuditLogger auditLogger;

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

        LocalDateTime now = LocalDateTime.now();
        entity.setReviewedAt(now);
        entity.setReviewedBy(auth.getName());

        if (req.isApprove()) {
            entity.setReviewStatus("APPROVED");
            supportDB.saveReceipt(SupportReceipt.builder()
                    .receiptId("SRCP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                    .requestId(entity.getRequestId())
                    .beneficiaryId(entity.getBeneficiaryId())
                    .campaignId(entity.getCampaignId())
                    .supportAmount(entity.getRequestedAmount())
                    .receivedAt(now)
                    .supportNote("Đã phê duyệt giải ngân từ quỹ chiến dịch.")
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

        return ApiResponse.ok("Đã lưu kết quả thẩm định hồ sơ.", saved);
    }

    @Data
    public static class ReviewSupportDecision {
        private boolean approve;
        private String rejectionReason;
    }
}
