package com.ooad.charity.external.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * «subsystem» PaymentSystem — Hiện thực IPaymentSystem (Subsystem Design Mục 2.1).
 * Tích hợp tạo payload VietQR, xác thực chữ ký HMAC-SHA256 (bảo vệ cả trạng thái paymentStatus)
 * và đối chiếu số tiền giao dịch gốc.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentSystem implements IPaymentSystem {

    private static final Set<String> ALLOWED_CALLBACK_STATUSES = Set.of("SUCCESS", "FAILED", "PENDING_RETRY");
    private static final Set<String> TERMINAL_STATUSES = Set.of("SUCCESS", "FAILED", "ABNORMAL");

    private final CampaignDB campaignDB;
    private final ObjectMapper objectMapper;

    /** Kho trạng thái phía cổng thanh toán mô phỏng để queryTransactionStatus đối soát độc lập với DB nội bộ. */
    private final Map<String, String> simulatedGatewayStatuses = new ConcurrentHashMap<>();

    @Value("${app.payment.hmac-secret:CharityPaymentGatewayWebhookSecret2026}")
    private String hmacSecret;

    @Override
    public String sendPaymentRequest(String transactionId, BigDecimal amount) {
        simulatedGatewayStatuses.putIfAbsent(transactionId, "PENDING");
        String sig = computeHmac(buildCanonicalPayload(transactionId, amount, "PENDING"));
        log.info("[PaymentSystem] Created payment/QR request txnId={}, amount={}", transactionId, amount);
        return "VIETQR|MBBANK|202688889999|" + amount + "|UNGHO " + transactionId + "|SIG=" + sig.substring(0, 12);
    }

    /**
     * Xác thực chữ ký HMAC-SHA256 từ cổng thanh toán trên chuỗi canonical gồm (transactionId|amount|status).
     * So sánh hằng thời gian để chống timing attack.
     */
    @Override
    public boolean verifyCallbackSignature(String transactionId, BigDecimal amount, String status, String signature) {
        if (transactionId == null || transactionId.isBlank()
                || amount == null
                || status == null || status.isBlank()
                || signature == null || signature.isBlank()) {
            return false;
        }
        String expected = computeHmac(buildCanonicalPayload(transactionId, amount, status));
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                signature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    @Override
    public PaymentTransaction handlePaymentCallback(String callbackData) {
        if (callbackData == null || callbackData.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Dữ liệu phản hồi từ cổng thanh toán bị rỗng.");
        }
        try {
            JsonNode root = objectMapper.readTree(callbackData);
            String transactionId = root.path("transactionId").asText("");
            BigDecimal amount = root.has("amount") && !root.get("amount").isNull()
                    ? new BigDecimal(root.get("amount").asText())
                    : null;
            String status = root.path("status").asText("");
            String signature = root.path("signature").asText("");
            return handlePaymentCallback(transactionId, amount, status, signature);
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Định dạng dữ liệu phản hồi cổng thanh toán không hợp lệ.");
        }
    }

    @Override
    public PaymentTransaction handlePaymentCallback(String transactionId, BigDecimal amount, String status, String signature) {
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!verifyCallbackSignature(transactionId, amount, normalizedStatus, signature)) {
            log.warn("[PaymentSystem] Invalid HMAC-SHA256 callback signature for txnId={}", transactionId);
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Chữ ký HMAC-SHA256 phản hồi từ cổng thanh toán không hợp lệ.");
        }
        if (!ALLOWED_CALLBACK_STATUSES.contains(normalizedStatus)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Trạng thái thanh toán không hợp lệ (chỉ chấp nhận SUCCESS, FAILED hoặc PENDING_RETRY).");
        }

        PaymentTransaction tx = campaignDB.getPaymentTransaction(transactionId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy giao dịch thanh toán tương ứng với mã " + transactionId + "."));

        if (TERMINAL_STATUSES.contains(tx.getPaymentStatus().toUpperCase(Locale.ROOT))) {
            return tx;
        }

        // Chữ ký hợp lệ nhưng số tiền sai lệch so với giao dịch gốc -> đánh dấu ABNORMAL
        if (tx.getAmount() != null && amount.compareTo(tx.getAmount()) != 0) {
            log.error("[PaymentSystem] Amount mismatch on txnId={}: expected={}, received={}",
                    transactionId, tx.getAmount(), amount);
            tx.setPaymentStatus("ABNORMAL");
            tx.setSignature(signature.trim());
            tx.setUpdatedAt(LocalDateTime.now());
            return campaignDB.savePaymentTransaction(tx);
        }

        tx.setPaymentStatus(normalizedStatus);
        tx.setSignature(signature.trim());
        tx.setUpdatedAt(LocalDateTime.now());
        simulatedGatewayStatuses.put(transactionId, normalizedStatus);
        return campaignDB.savePaymentTransaction(tx);
    }

    @Override
    public String queryTransactionStatus(String transactionId) {
        String gatewayStatus = simulatedGatewayStatuses.get(transactionId);
        if (gatewayStatus != null && !gatewayStatus.isBlank()) {
            return gatewayStatus;
        }
        return campaignDB.getPaymentTransaction(transactionId)
                .map(PaymentTransaction::getPaymentStatus)
                .orElse("NOT_FOUND");
    }

    @Override
    public void recordSimulatedGatewayStatus(String transactionId, String status) {
        if (transactionId != null && !transactionId.isBlank() && status != null && !status.isBlank()) {
            simulatedGatewayStatuses.put(transactionId.trim(), status.trim().toUpperCase(Locale.ROOT));
        }
    }

    public String computeHmac(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tính toán chữ ký HMAC-SHA256.", e);
        }
    }

    public String buildCanonicalPayload(String transactionId, BigDecimal amount, String status) {
        String normalizedAmt = amount != null ? amount.stripTrailingZeros().toPlainString() : "0";
        String normalizedStatus = status != null ? status.trim().toUpperCase(Locale.ROOT) : "";
        return transactionId + "|" + normalizedAmt + "|" + normalizedStatus;
    }
}
