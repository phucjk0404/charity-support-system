package com.ooad.charity.application.donoractivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.external.payment.PaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import jakarta.persistence.OptimisticLockException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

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
    private static final int MAX_IDEMPOTENCY_CACHE = 1000;

    private final CampaignDB campaignDB;
    private final UserDB userDB;
    private final IPaymentSystem paymentSystem;
    private final PaymentSystem paymentSystemImpl;
    private final AuditLogger auditLogger;
    private final TransactionTemplate transactionTemplate;

    private final Map<String, Map<String, Object>> idempotencyStore = new ConcurrentHashMap<>();

    @Value("${app.payment.demo-simulator-enabled:true}")
    private boolean demoSimulatorEnabled;

    /**
     * UC 2.5: Danh sách chiến dịch đang mở tiếp nhận quyên góp (OPEN && acceptingDonations).
     */
    @GetMapping("/donations/campaigns/open")
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    public ApiResponse<List<Campaign>> listOpenDonationCampaigns() {
        return ApiResponse.ok(campaignDB.getOpenDonationCampaigns());
    }

    @PostMapping("/donations")
    @PreAuthorize("hasRole('DONOR')")
    @Transactional
    public ApiResponse<Map<String, Object>> initiateDonation(
            Authentication auth,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreateDonationRequest req
    ) {
        String normalizedKey = (idempotencyKey != null && !idempotencyKey.isBlank())
                ? auth.getName() + ":" + idempotencyKey.trim()
                : null;
        if (normalizedKey != null && idempotencyStore.containsKey(normalizedKey)) {
            return ApiResponse.ok("Khởi tạo phiên quyên góp QR thành công (Idempotent).",
                    idempotencyStore.get(normalizedKey));
        }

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
                .message(req.getMessage() != null ? req.getMessage().trim() : null)
                .donatedAt(now)
                .confirmed(false)
                .build();
        campaignDB.saveDonation(donation);

        String qrPayload = paymentSystem.sendPaymentRequest(txnId, initialAmount);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("donationId", donationId);
        payload.put("transactionId", txnId);
        payload.put("campaignId", campaign.getCampaignId());
        payload.put("campaignName", campaign.getCampaignName());
        payload.put("amount", initialAmount);
        payload.put("paymentStatus", tx.getPaymentStatus());
        payload.put("donatedAt", now);
        payload.put("qrPayload", qrPayload);

        if (normalizedKey != null) {
            if (idempotencyStore.size() >= MAX_IDEMPOTENCY_CACHE) {
                idempotencyStore.clear();
            }
            idempotencyStore.put(normalizedKey, payload);
        }

        auditLogger.log(auth.getName(), "INITIATE_DONATION", donationId,
                "campaign=" + campaign.getCampaignId() + ", txnId=" + txnId);
        return ApiResponse.ok("Khởi tạo phiên quyên góp QR thành công.", payload);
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

    /**
     * UC 2.18 (Môi trường dev/demo): Mô phỏng cổng thanh toán ký HMAC-SHA256 hợp lệ và gọi Webhook đối soát.
     * Không bao giờ để lộ khóa bí mật HMAC ra Frontend.
     */
    @PostMapping("/payments/demo-gateway/simulate")
    @PreAuthorize("hasAnyRole('DONOR','ADMIN')")
    public ApiResponse<PaymentTransaction> simulateDemoGatewayCallback(
            Authentication auth,
            @Valid @RequestBody SimulateGatewayRequest req
    ) {
        if (!demoSimulatorEnabled) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Cổng mô phỏng thanh toán đang tắt.");
        }
        Donation donation = campaignDB.findDonationByTransactionId(req.getTransactionId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch quyên góp."));
        if (!hasRole(auth, "ADMIN") && !auth.getName().equals(donation.getDonorAccountId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền đối soát giao dịch của người khác.");
        }

        BigDecimal effectiveAmount = req.getAmount() != null ? req.getAmount() : donation.getAmount();
        if (effectiveAmount == null) {
            effectiveAmount = BigDecimal.ZERO;
        }
        String signature = paymentSystemImpl.computeHmac(
                paymentSystemImpl.buildCanonicalPayload(req.getTransactionId(), effectiveAmount)
        );

        PaymentCallbackRequest callbackReq = new PaymentCallbackRequest();
        callbackReq.setTransactionId(req.getTransactionId());
        callbackReq.setAmount(effectiveAmount);
        callbackReq.setStatus(req.getStatus());
        callbackReq.setSignature(signature);
        return handlePaymentCallback(callbackReq);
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

            auditLogger.log(donation.getDonorAccountId(), "PAYMENT_CONFIRMED", tx.getTransactionId(),
                    "campaign=" + campaign.getCampaignId() + ", amount=" + req.getAmount());
        } else {
            auditLogger.log("PAYMENT_GATEWAY", "PAYMENT_" + tx.getPaymentStatus(), tx.getTransactionId(),
                    "amount=" + tx.getAmount());
        }

        return ApiResponse.ok("Đã đối soát phản hồi thanh toán.", tx);
    }

    /**
     * UC 2.6 (AS01 Mục 3.6.3): mặc định chỉ hiển thị các khoản quyên góp đã được xác nhận thanh toán thành công.
     */
    @GetMapping("/donations/my-history")
    @PreAuthorize("hasRole('DONOR')")
    @Transactional(readOnly = true)
    public ApiResponse<List<DonationDetailDTO>> getMyDonationHistory(
            Authentication auth,
            @RequestParam(defaultValue = "false") boolean includeUnconfirmed
    ) {
        List<Donation> list = campaignDB.getDonationsByDonor(auth.getName());
        if (!includeUnconfirmed) {
            list = list.stream().filter(Donation::isConfirmed).toList();
        }
        return ApiResponse.ok(list.stream().map(this::toDetailDTO).toList());
    }

    /**
     * UC 2.18: Lấy thông tin phiên thanh toán theo transactionId (chủ giao dịch hoặc Admin/Kế toán).
     */
    @GetMapping("/donations/by-transaction/{transactionId}")
    @PreAuthorize("hasAnyRole('DONOR','ADMIN','ACCOUNTANT')")
    @Transactional(readOnly = true)
    public ApiResponse<DonationDetailDTO> getByTransactionId(
            Authentication auth,
            @PathVariable String transactionId
    ) {
        Donation donation = campaignDB.findDonationByTransactionId(transactionId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch quyên góp."));
        enforceDonationReadAccess(auth, donation);
        return ApiResponse.ok(toDetailDTO(donation));
    }

    /**
     * UC 2.6: Xem chi tiết biên lai quyên góp (kiểm tra đúng chủ sở hữu hoặc ADMIN/ACCOUNTANT).
     */
    @GetMapping("/donations/{donationId}")
    @PreAuthorize("hasAnyRole('DONOR','ADMIN','ACCOUNTANT')")
    @Transactional(readOnly = true)
    public ApiResponse<DonationDetailDTO> getDonationDetail(
            Authentication auth,
            @PathVariable String donationId
    ) {
        Donation donation = campaignDB.getDonationById(donationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chứng từ quyên góp."));
        enforceDonationReadAccess(auth, donation);
        return ApiResponse.ok(toDetailDTO(donation));
    }

    private void enforceDonationReadAccess(Authentication auth, Donation donation) {
        if (hasRole(auth, "ADMIN") || hasRole(auth, "ACCOUNTANT")) {
            return;
        }
        if (!auth.getName().equals(donation.getDonorAccountId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền xem chứng từ quyên góp của người khác (403 Forbidden).");
        }
    }

    private boolean hasRole(Authentication auth, String role) {
        if (auth == null) return false;
        String target = "ROLE_" + role;
        for (GrantedAuthority authority : auth.getAuthorities()) {
            if (target.equals(authority.getAuthority())) {
                return true;
            }
        }
        return false;
    }

    private DonationDetailDTO toDetailDTO(Donation donation) {
        Optional<Campaign> campaign = campaignDB.getCampaignById(donation.getCampaignId());
        Optional<PaymentTransaction> tx = campaignDB.getPaymentTransaction(donation.getTransactionId());
        Optional<Account> donor = userDB.getAccountById(donation.getDonorAccountId());
        String qrPayload = paymentSystem.sendPaymentRequest(
                donation.getTransactionId(),
                donation.getAmount() != null ? donation.getAmount() : BigDecimal.ZERO
        );

        return DonationDetailDTO.builder()
                .donationId(donation.getDonationId())
                .campaignId(donation.getCampaignId())
                .campaignName(campaign.map(Campaign::getCampaignName).orElse(donation.getCampaignId()))
                .donorAccountId(donation.getDonorAccountId())
                .donorName(donor.map(Account::getFullName).orElse(donation.getDonorAccountId()))
                .transactionId(donation.getTransactionId())
                .amount(donation.getAmount())
                .message(donation.getMessage())
                .donatedAt(donation.getDonatedAt())
                .confirmed(donation.isConfirmed())
                .paymentStatus(tx.map(PaymentTransaction::getPaymentStatus)
                        .orElse(donation.isConfirmed() ? "SUCCESS" : "PENDING"))
                .signature(tx.map(PaymentTransaction::getSignature).orElse(null))
                .qrPayload(qrPayload)
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DonationDetailDTO {
        private String donationId;
        private String campaignId;
        private String campaignName;
        private String donorAccountId;
        private String donorName;
        private String transactionId;
        private BigDecimal amount;
        private String message;
        private LocalDateTime donatedAt;
        private boolean confirmed;
        private String paymentStatus;
        private String signature;
        private String qrPayload;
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

    @Data
    public static class SimulateGatewayRequest {
        @NotBlank
        private String transactionId;
        private BigDecimal amount;
        @NotBlank
        private String status; // SUCCESS, FAILED, PENDING_RETRY
    }
}
