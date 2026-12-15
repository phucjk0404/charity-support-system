package com.ooad.charity.application.donoractivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import jakarta.persistence.OptimisticLockException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * DonationController — Application::DonorActivities (UC 2.5, 2.6, 2.18).
 * Sở hữu: Mảng 3.
 */
@Slf4j
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class DonationController {

    private static final int MAX_OPTIMISTIC_LOCK_RETRIES = 3;

    private final CampaignDB campaignDB;
    private final IPaymentSystem paymentSystem;
    private final TransactionTemplate transactionTemplate;

    @PostMapping("/donations")
    @PreAuthorize("hasRole('DONOR')")
    @Transactional
    public ApiResponse<Map<String, Object>> initiateDonation(
            Authentication auth,
            @Valid @RequestBody CreateDonationRequest req
    ) {
        Campaign campaign = campaignDB.getCampaignById(req.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        if (!"OPEN".equalsIgnoreCase(campaign.getStatus()) || !campaign.isAcceptingDonations()) {
            throw new BusinessException("Chiến dịch hiện không tiếp nhận quyên góp.");
        }

        BigDecimal initialAmount = req.getAmount() != null ? req.getAmount() : BigDecimal.ZERO;
        if (req.getAmount() != null && req.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Số tiền quyên góp phải lớn hơn 0.");
        }
        String txnId = "TXN-QR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String donationId = "DON-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        LocalDateTime now = LocalDateTime.now();

        PaymentTransaction tx = PaymentTransaction.builder()
                .transactionId(txnId)
                .amount(initialAmount)
                .paymentStatus("PENDING")
                .createdAt(now)
                .updatedAt(now)
                .build();
        campaignDB.savePaymentTransaction(tx);

        Donation donation = Donation.builder()
                .donationId(donationId)
                .campaignId(campaign.getCampaignId())
                .donorAccountId(auth.getName())
                .transactionId(txnId)
                .amount(initialAmount)
                .message(req.getMessage())
                .donatedAt(now)
                .confirmed(false)
                .build();
        campaignDB.saveDonation(donation);

        String qrPayload = paymentSystem.sendPaymentRequest(txnId, initialAmount);

        return ApiResponse.ok("Khởi tạo phiên quyên góp QR thành công.", Map.of(
                "donationId", donationId,
                "transactionId", txnId,
                "qrPayload", qrPayload
        ));
    }

    /**
     * Webhook đối soát từ Cổng thanh toán — đúng trình tự Architecture Handbook Mục 2.3.4.3 & Hình 12:
     * 1) Xác thực chữ ký HMAC-SHA256 & hợp lệ số tiền trước,
     * 2) Kiểm tra Idempotency chống trùng,
     * 3) Cập nhật ACID + tự động đọc lại và thử lại tối đa 3 lần khi xung đột khóa lạc quan @Version trên Campaign.
     */
    @PostMapping("/payments/webhook/callback")
    public ApiResponse<PaymentTransaction> handlePaymentCallback(@Valid @RequestBody PaymentCallbackRequest req) {
        if (!paymentSystem.verifyCallbackSignature(req.getTransactionId(), req.getAmount(), req.getSignature())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Chữ ký HMAC-SHA256 phản hồi từ cổng thanh toán không hợp lệ.");
        }
        if ("SUCCESS".equalsIgnoreCase(req.getStatus())
                && (req.getAmount() == null || req.getAmount().compareTo(BigDecimal.ZERO) <= 0)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Số tiền xác nhận thanh toán thành công phải lớn hơn 0.");
        }

        RuntimeException lastConflict = null;
        for (int attempt = 1; attempt <= MAX_OPTIMISTIC_LOCK_RETRIES; attempt++) {
            try {
                return transactionTemplate.execute(status -> applyPaymentCallbackInTx(req));
            } catch (ObjectOptimisticLockingFailureException | OptimisticLockException ex) {
                lastConflict = ex;
                log.warn("[DonationController] Optimistic lock conflict on campaign update for txnId={} (attempt {}/{}), retrying...",
                        req.getTransactionId(), attempt, MAX_OPTIMISTIC_LOCK_RETRIES);
            }
        }
        throw lastConflict;
    }

    private ApiResponse<PaymentTransaction> applyPaymentCallbackInTx(PaymentCallbackRequest req) {
        if (campaignDB.isAlreadyProcessed(req.getTransactionId())) {
            return ApiResponse.ok("Giao dịch đã được xử lý trước đó (Idempotent).",
                    campaignDB.getPaymentTransaction(req.getTransactionId()).orElseThrow());
        }

        PaymentTransaction tx = paymentSystem.handlePaymentCallback(
                req.getTransactionId(), req.getAmount(), req.getStatus(), req.getSignature()
        );

        if ("SUCCESS".equalsIgnoreCase(tx.getPaymentStatus())) {
            Donation donation = campaignDB.findDonationByTransactionId(req.getTransactionId())
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy khoản quyên góp."));
            donation.setAmount(req.getAmount());
            donation.setConfirmed(true);
            campaignDB.saveDonation(donation);

            Campaign campaign = campaignDB.getCampaignById(donation.getCampaignId())
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
            campaign.setCollectedAmount(campaign.getCollectedAmount().add(req.getAmount()));
            campaignDB.save(campaign);
        }

        return ApiResponse.ok("Đã đối soát phản hồi thanh toán.", tx);
    }

    /**
     * UC 2.6 (AS01 Mục 3.6.3): mặc định chỉ hiển thị các khoản quyên góp đã được xác nhận thanh toán thành công.
     */
    @GetMapping("/donations/my-history")
    @PreAuthorize("hasRole('DONOR')")
    public ApiResponse<List<Donation>> getMyDonationHistory(
            Authentication auth,
            @RequestParam(defaultValue = "false") boolean includeUnconfirmed
    ) {
        List<Donation> list = campaignDB.getDonationsByDonor(auth.getName());
        if (!includeUnconfirmed) {
            list = list.stream().filter(Donation::isConfirmed).toList();
        }
        return ApiResponse.ok(list);
    }

    @Data
    public static class CreateDonationRequest {
        @NotBlank
        private String campaignId;
        private BigDecimal amount;
        private String message;
    }

    @Data
    public static class PaymentCallbackRequest {
        @NotBlank
        private String transactionId;
        private BigDecimal amount;
        @NotBlank
        private String status; // SUCCESS, FAILED, PENDING_RETRY
        private String signature;
    }
}
