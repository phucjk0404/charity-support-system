package com.ooad.charity.external.payment;

import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.external.interfaces.IPaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HexFormat;

/**
 * «subsystem» PaymentSystem — Hiện thực IPaymentSystem (Architecture Handbook Mục 2.3.5).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentSystem implements IPaymentSystem {

    private final CampaignDB campaignDB;

    @Value("${app.payment.hmac-secret:CharityPaymentGatewayWebhookSecret2026}")
    private String hmacSecret;

    @Override
    public String sendPaymentRequest(String transactionId, BigDecimal amount) {
        String sig = computeHmac(transactionId + "|" + amount);
        log.info("[PaymentSystem] Created payment/QR request txnId={}, amount={}", transactionId, amount);
        return "VIETQR|MBBANK|202688889999|" + amount + "|UNGHO " + transactionId + "|SIG=" + sig.substring(0, 12);
    }

    @Override
    public PaymentTransaction handlePaymentCallback(String transactionId, BigDecimal amount, String status, String signature) {
        PaymentTransaction tx = campaignDB.getPaymentTransaction(transactionId)
                .orElseGet(() -> PaymentTransaction.builder()
                        .transactionId(transactionId)
                        .amount(amount)
                        .createdAt(LocalDateTime.now())
                        .build());

        tx.setAmount(amount);
        tx.setPaymentStatus(status);
        tx.setSignature(signature != null ? signature : computeHmac(transactionId + "|" + amount));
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
            return "demo-signature";
        }
    }
}
