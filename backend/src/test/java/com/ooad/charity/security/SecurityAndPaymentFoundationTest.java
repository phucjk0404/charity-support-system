package com.ooad.charity.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.domain.user.SignInSession;
import com.ooad.charity.external.notification.RetryJob;
import com.ooad.charity.external.payment.PaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.UserDB;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration tests for shared architectural mechanisms (Architecture Handbook 2.3.1, 2.3.5, 2.3.6):
 * - JWT + 2FA OTP login & session invalidation (signout)
 * - 30-minute idle session timeout & lastAccessedAt refresh in SecurityFilter
 * - HMAC-SHA256 webhook signature verification in PaymentSystem
 * - RetryJob reconciliation for PENDING_RETRY payment transactions
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class SecurityAndPaymentFoundationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthSecurityService authSecurityService;

    @Autowired
    private UserDB userDB;

    @Autowired
    private CampaignDB campaignDB;

    @Autowired
    private PaymentSystem paymentSystem;

    @Autowired
    private RetryJob retryJob;

    @Test
    void signIn_returnsProfileFieldsAndEnforcesOtpForAdmin() throws Exception {
        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "nhahaotam",
                                "password", "MatKhau123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.email").value("minhquang@gmail.com"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0912345678"))
                .andExpect(jsonPath("$.data.role").value("DONOR"));

        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "admin",
                                "password", "MatKhau123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.requireOtp").value(true));

        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "admin",
                                "password", "MatKhau123",
                                "otp", "123456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.role").value("ADMIN"));
    }

    @Test
    void signOut_invalidatesSessionAndRejectsReusedJwt() throws Exception {
        String token = signInAndGetToken("nhahaotam", "MatKhau123", null);

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // Unauthenticated signout must be rejected
        mockMvc.perform(post("/api/auth/signout"))
                .andExpect(status().is(anyOf(is(401), is(403))));

        // Authenticated signout succeeds and invalidates SignInSession
        mockMvc.perform(post("/api/auth/signout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Reusing the invalidated token must be rejected
        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().is(anyOf(is(401), is(403))));
    }

    @Test
    void securityFilter_refreshesLastAccessedAtAndExpiresAfter30MinIdle() throws Exception {
        String token = signInAndGetToken("nhahaotam", "MatKhau123", null);
        String sessionId = authSecurityService.verifyAccessToken(token).get("sessionId", String.class);
        assertThat(sessionId).isNotBlank();

        // Within 30-minute window: request succeeds and refreshes lastAccessedAt
        SignInSession session = userDB.getSessionById(sessionId).orElseThrow();
        LocalDateTime fiveMinAgo = LocalDateTime.now().minusMinutes(5);
        session.setLastAccessedAt(fiveMinAgo);
        userDB.saveSession(session);

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        SignInSession refreshed = userDB.getSessionById(sessionId).orElseThrow();
        assertThat(refreshed.isActive()).isTrue();
        assertThat(refreshed.getLastAccessedAt()).isAfter(fiveMinAgo);

        // Beyond 30-minute idle timeout: request is rejected and session is deactivated
        refreshed.setLastAccessedAt(LocalDateTime.now().minusMinutes(31));
        userDB.saveSession(refreshed);

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().is(anyOf(is(401), is(403))));

        SignInSession expired = userDB.getSessionById(sessionId).orElseThrow();
        assertThat(expired.isActive()).isFalse();
    }

    @Test
    void paymentWebhook_rejectsInvalidHmacAndAcceptsValidHmac() throws Exception {
        String donorToken = signInAndGetToken("nhahaotam", "MatKhau123", null);

        MvcResult initRes = mockMvc.perform(post("/api/donations")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-01",
                                "amount", 50000,
                                "message", "Test HMAC webhook verification"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.transactionId").isNotEmpty())
                .andReturn();

        JsonNode initBody = objectMapper.readTree(initRes.getResponse().getContentAsString());
        String txnId = initBody.path("data").path("transactionId").asText();
        BigDecimal amount = new BigDecimal("50000");
        String validSig = paymentSystem.computeHmac(paymentSystem.buildCanonicalPayload(txnId, amount));

        assertThat(paymentSystem.verifyCallbackSignature(txnId, amount, validSig)).isTrue();
        assertThat(paymentSystem.verifyCallbackSignature(txnId, amount, "tampered-signature")).isFalse();
        assertThat(paymentSystem.verifyCallbackSignature(txnId, amount, "")).isFalse();

        // Invalid signature must be rejected with 400 Bad Request
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", 50000,
                                "status", "SUCCESS",
                                "signature", "invalid-hmac-signature"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // Valid HMAC-SHA256 signature succeeds
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", 50000,
                                "status", "SUCCESS",
                                "signature", validSig
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.paymentStatus").value("SUCCESS"));
    }

    @Test
    void retryJob_reconcilesPendingRetryPaymentTransactions() {
        String txnId = "TXN-RETRY-TEST-01";
        LocalDateTime now = LocalDateTime.now();
        campaignDB.savePaymentTransaction(PaymentTransaction.builder()
                .transactionId(txnId)
                .amount(new BigDecimal("100000"))
                .paymentStatus("PENDING_RETRY")
                .createdAt(now)
                .updatedAt(now)
                .build());

        retryJob.retryPendingPaymentTransactions();

        assertThat(campaignDB.findPendingRetryTransactions())
                .extracting(PaymentTransaction::getTransactionId)
                .contains(txnId);
        assertThat(paymentSystem.queryTransactionStatus(txnId)).isEqualTo("PENDING_RETRY");
    }

    private String signInAndGetToken(String username, String password, String otp) throws Exception {
        Map<String, String> payload = otp == null
                ? Map.of("username", username, "password", password)
                : Map.of("username", username, "password", password, "otp", otp);
        MvcResult result = mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.path("data").path("accessToken").asText();
    }
}
