package com.ooad.charity.config;

import com.ooad.charity.application.donoractivities.DonationController;
import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.external.payment.PaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

/**
 * DemoPaymentGatewayController — Bộ giả lập Cổng thanh toán (môi trường dev/demo, UC 2.18).
 * Đặt tại gói hạ tầng config để tách biệt hoàn toàn với DonorActivities, bảo đảm
 * DonationController chỉ phụ thuộc giao diện IPaymentSystem theo đúng Subsystem Design.
 */
@RestController
@RequestMapping("/api/payments/demo-gateway")
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@RequiredArgsConstructor
public class DemoPaymentGatewayController {

    private final CampaignDB campaignDB;
    private final PaymentSystem paymentSystem;
    private final DonationController donationController;

    @Value("${app.payment.demo-simulator-enabled:true}")
    private boolean demoSimulatorEnabled;

    @PostMapping("/simulate")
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
        boolean isAdmin = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);
        if (!isAdmin && !auth.getName().equals(donation.getDonorAccountId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN,
                    "Bạn không có quyền đối soát giao dịch của người khác.");
        }

        BigDecimal effectiveAmount = req.getAmount() != null ? req.getAmount() : donation.getAmount();
        if (effectiveAmount == null) {
            effectiveAmount = BigDecimal.ZERO;
        }
        paymentSystem.recordSimulatedGatewayStatus(req.getTransactionId(), req.getStatus());
        String signature = paymentSystem.computeHmac(
                paymentSystem.buildCanonicalPayload(req.getTransactionId(), effectiveAmount, req.getStatus())
        );

        DonationController.PaymentCallbackRequest callbackReq = new DonationController.PaymentCallbackRequest();
        callbackReq.setTransactionId(req.getTransactionId());
        callbackReq.setAmount(effectiveAmount);
        callbackReq.setStatus(req.getStatus());
        callbackReq.setSignature(signature);
        return donationController.handlePaymentCallback(callbackReq);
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
