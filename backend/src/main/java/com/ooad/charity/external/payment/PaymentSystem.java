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
import java.util.Set;

/**
 * «subsystem» PaymentSystem — Hiện thực IPaymentSystem (Architecture Handbook Mục 2.3.5).
 * Tích hợp tạo payload VietQR và xác thực chữ ký HMAC-SHA256 cho Webhook phản hồi cổng thanh toán.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentSystem implements IPaymentSystem {

    private static final Set<String> ALLOWED_CALLBACK_STATUSES = Set.of("SUCCESS", "FAILED", "PENDING_RETRY");

    private final CampaignDB campaignDB;
    private final ObjectMapper objectMapper;

    @Value("${app.payment.hmac-secret:CharityPaymentGatewayWebhookSecret2026}")
    private String hmacSecret;

    @Override
    public String sendPaymentRequest(String transactionId, BigDecimal amount) {
        String sig = computeHmac(buildCanonicalPayload(transactionId, amount));
        log.info("[PaymentSystem] Created payment/QR request txnId={}, amount={}", transactionId, amount);
        return "VIETQR|MBBANK|202688889999|" + amount + "|UNGHO " + transactionId + "|SIG=" + sig.substring(0, 12);
    }

    /**
     * Xác thực chữ ký HMAC-SHA256 từ cổng thanh toán (Bang_Chuan_Lop: PaymentTransaction.verifyCallbackSignature).
     * So sánh hằng thời gian để chống timing attack.
     */
    @Override
    public boolean verifyCallbackSignature(String transactionId, BigDecimal amount, String signature) {
        if (transactionId == null || transactionId.isBlank() || amount == null || signature == null || signature.isBlank()) {
            return false;
        }
        String expected = computeHmac(buildCanonicalPayload(transactionId, amount));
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
        if (!verifyCallbackSignature(transactionId, amount, signature)) {
            log.warn("[PaymentSystem] Invalid HMAC-SHA256 callback signature for txnId={}", transactionId);
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Chữ ký HMAC-SHA256 phản hồi từ cổng thanh toán không hợp lệ.");
        }
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_CALLBACK_STATUSES.contains(normalizedStatus)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Trạng thái thanh toán không hợp lệ (chỉ chấp nhận SUCCESS, FAILED hoặc PENDING_RETRY).");
        }

        PaymentTransaction tx = campaignDB.getPaymentTransaction(transactionId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy giao dịch thanh toán tương ứng với mã " + transactionId + "."));

        tx.setAmount(amount);
        tx.setPaymentStatus(normalizedStatus);
        tx.setSignature(signature.trim());
        tx.setUpdatedAt(LocalDateTime.now());
        return campaignDB.savePaymentTransaction(tx);
    }

    @Override
    public String queryTransactionStatus(String transactionId) {
        return campaignDB.getPaymentTransaction(transactionId)
                .map(PaymentTransaction::getPaymentStatus)
                .orElse("NOT_FOUND");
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

    public String buildCanonicalPayload(String transactionId, BigDecimal amount) {
        return transactionId + "|" + (amount != null ? amount.stripTrailingZeros().toPlainString() : "0");
    }
}
