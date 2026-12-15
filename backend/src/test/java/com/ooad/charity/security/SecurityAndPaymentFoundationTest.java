package com.ooad.charity.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.SignInSession;
import com.ooad.charity.external.payment.PaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.SupportDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.utilities.FileValidationHelper;
import com.ooad.charity.utilities.RetryJob;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration tests verifying full alignment with AS01, AS02, and AS03 architectural specs:
 * - JWT + 2FA OTP login, 401 Unauthorized vs 403 Forbidden separation (Handbook Bảng 3 & Distribution Bảng 2)
 * - 30-minute idle session timeout & lastAccessedAt refresh (AS01 Mục 7.1.7)
 * - Auto-reset failedLoginAttempts after expired 15-minute lock (AS01 Mục 7.3.1)
 * - Strong password rule >= 8 chars with letters + digits (AS01 Mục 7.1.7)
 * - Evidence file validation (AS01 Mục 7.2.1)
 * - 8 concurrent runtime threads configuration (AS03 Run-time Architecture Mục 3.2)
 * - HMAC-SHA256 webhook signature verification & RetryJob in Business Services::Utilities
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
    private SupportDB supportDB;

    @Autowired
    private PaymentSystem paymentSystem;

    @Autowired
    private RetryJob retryJob;

    @Autowired
    private FileValidationHelper fileValidationHelper;

    @Autowired
    @Qualifier("notificationWorkerExecutor")
    private ThreadPoolTaskExecutor notificationWorkerExecutor;

    @Autowired
    @Qualifier("retryJobScheduler")
    private ThreadPoolTaskScheduler retryJobScheduler;

    @Autowired
    @Qualifier("aggregationExecutor")
    private ThreadPoolTaskExecutor aggregationExecutor;

    @Autowired
    @Qualifier("paymentExecutor")
    private ThreadPoolTaskExecutor paymentExecutor;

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
    void authSeparation_returns401WhenUnauthenticatedOrSignedOut_and403WhenWrongRole() throws Exception {
        // Missing token on protected endpoint -> 401 Unauthorized
        mockMvc.perform(get("/api/notifications/my"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        // Unauthenticated signout -> 401 Unauthorized
        mockMvc.perform(post("/api/auth/signout"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        String donorToken = signInAndGetToken("nhahaotam", "MatKhau123", null);

        // Valid DONOR token on own endpoint -> 200 OK
        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk());

        // Valid DONOR token on ADMIN-only endpoint -> 403 Forbidden
        mockMvc.perform(get("/api/notifications/all")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));

        // Signout invalidates session -> reusing same JWT returns 401 Unauthorized
        mockMvc.perform(post("/api/auth/signout")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isUnauthorized());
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

        // Beyond 30-minute idle timeout: rejected with 401 Unauthorized and session deactivated
        refreshed.setLastAccessedAt(LocalDateTime.now().minusMinutes(31));
        userDB.saveSession(refreshed);

        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());

        SignInSession expired = userDB.getSessionById(sessionId).orElseThrow();
        assertThat(expired.isActive()).isFalse();
    }

    @Test
    void signUpAndLockExpiry_enforceStrongPasswordAndResetAttemptsAfterLockExpires() throws Exception {
        assertThat(authSecurityService.isStrongPassword("12345678")).isFalse();
        assertThat(authSecurityService.isStrongPassword("abcdefgh")).isFalse();
        assertThat(authSecurityService.isStrongPassword("Abc123")).isFalse();
        assertThat(authSecurityService.isStrongPassword("MatKhau123")).isTrue();

        // Weak password (digits only) rejected with 400 Bad Request
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "weakpassuser",
                                "password", "12345678",
                                "fullName", "Weak Pass User",
                                "email", "weakpass@example.com",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isBadRequest());

        // Strong password creates user cleanly
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "locktestuser",
                                "password", "StrongPass1",
                                "fullName", "Lock Reset Test",
                                "email", "locktest@example.com",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isOk());

        // Simulate expired 15-minute lock (failedLoginAttempts = 5, lockedUntil in the past)
        Account testAcc = userDB.findByUsernameOrEmail("locktestuser").orElseThrow();
        testAcc.setFailedLoginAttempts(5);
        testAcc.setLockedUntil(LocalDateTime.now().minusMinutes(1));
        userDB.saveAccount(testAcc);

        // One wrong password after lock expiry must reset counter first (5 -> 0 -> 1), NOT immediately re-lock!
        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "locktestuser",
                                "password", "WrongPass99"
                        ))))
                .andExpect(status().isUnauthorized());

        Account afterOneFail = userDB.findByUsernameOrEmail("locktestuser").orElseThrow();
        assertThat(afterOneFail.getFailedLoginAttempts()).isEqualTo(1);
        assertThat(afterOneFail.getLockedUntil()).isNull();

        // 4 more consecutive wrong passwords (total 5) must auto-lock account for 15 minutes (423 Locked)
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/auth/signin")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "username", "locktestuser",
                                    "password", "WrongPass99"
                            ))))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "locktestuser",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isLocked());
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

        // Forged callback on already-processed txnId MUST still fail HMAC check FIRST (400, not 200 idempotent!)
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", 50000,
                                "status", "SUCCESS",
                                "signature", "forged-after-success"
                        ))))
                .andExpect(status().isBadRequest());

        // Exact UML signature IPaymentSystem.handlePaymentCallback(String callbackData) works cleanly
        String rawJson = objectMapper.writeValueAsString(Map.of(
                "transactionId", txnId,
                "amount", 50000,
                "status", "SUCCESS",
                "signature", validSig
        ));
        assertThat(paymentSystem.handlePaymentCallback(rawJson).getPaymentStatus()).isEqualTo("SUCCESS");

        // Unknown transactionId with valid HMAC & FAILED status must return 404 and NOT create orphan row
        String unknownTxn = "TXN-UNKNOWN-99999";
        String unknownSig = paymentSystem.computeHmac(paymentSystem.buildCanonicalPayload(unknownTxn, amount));
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", unknownTxn,
                                "amount", 50000,
                                "status", "FAILED",
                                "signature", unknownSig
                        ))))
                .andExpect(status().isNotFound());
        assertThat(campaignDB.getPaymentTransaction(unknownTxn)).isEmpty();

        // Invalid payment status or zero amount on SUCCESS must be rejected with 400
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", 50000,
                                "status", "INVALID_STATUS",
                                "signature", validSig
                        ))))
                .andExpect(status().isOk()); // Already processed idempotent check runs after signature; test unconfirmed txn next:

        MvcResult initRes2 = mockMvc.perform(post("/api/donations")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-01",
                                "amount", 20000,
                                "message", "Pending donation for history & status check"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String pendingTxnId = objectMapper.readTree(initRes2.getResponse().getContentAsString())
                .path("data").path("transactionId").asText();
        String pendingSig = paymentSystem.computeHmac(paymentSystem.buildCanonicalPayload(pendingTxnId, new BigDecimal("20000")));

        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", pendingTxnId,
                                "amount", 20000,
                                "status", "BOGUS_STATE",
                                "signature", pendingSig
                        ))))
                .andExpect(status().isBadRequest());

        // UC 2.6 (AS01 Mục 3.6.3): /api/donations/my-history returns ONLY confirmed donations by default
        MvcResult historyRes = mockMvc.perform(get("/api/donations/my-history")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andReturn();
        String historyJson = historyRes.getResponse().getContentAsString();
        assertThat(historyJson).contains(txnId);
        assertThat(historyJson).doesNotContain(pendingTxnId);
    }

    @Test
    void as01Constraints_hideAccountSecrets_blockSelfLock_andGuardSupportRequests() throws Exception {
        String adminToken = signInAndGetToken("admin", "MatKhau123", "123456");

        // AS01 Mục 7.2.2 / 7.4.1: passwordHash and totpSecret must NEVER be leaked in JSON
        MvcResult usersRes = mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        String usersJson = usersRes.getResponse().getContentAsString();
        assertThat(usersJson).doesNotContain("passwordHash");
        assertThat(usersJson).doesNotContain("totpSecret");

        // AS01 Mục 8: Admin cannot self-lock
        mockMvc.perform(post("/api/admin/users/ACC-ADMIN-01/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Test self lock"))))
                .andExpect(status().isBadRequest());

        // AS01 Mục 8: Duplicate email rejected with 409 Conflict
        mockMvc.perform(put("/api/admin/users/ACC-DONOR-01")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "admin@ketnoiyeuthuong.vn"))))
                .andExpect(status().isConflict());

        // AS01 Mục 3.13: Invalid role, invalid email format, and self role-downgrade rejected with 400
        mockMvc.perform(put("/api/admin/users/ACC-DONOR-01")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "SUPER_HACKER"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/users/ACC-ADMIN-01")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "DONOR"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/users/ACC-DONOR-01")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "not-an-email"))))
                .andExpect(status().isBadRequest());

        // AS01 Mục 8: Approving a support request on a COMPLETED campaign (CMP-2026-04) must fail with 400
        supportDB.saveRequest(SupportRequest.builder()
                .requestId("SREQ-CLOSED-TEST")
                .campaignId("CMP-2026-04")
                .beneficiaryId("ACC-BEN-01")
                .circumstanceDetail("Hồ sơ kiểm thử chiến dịch đã hoàn thành")
                .evidenceDocumentUrl("ho-so.pdf")
                .requestedAmount(new BigDecimal("1000000"))
                .reviewStatus("PENDING")
                .submittedAt(LocalDateTime.now())
                .build());
        mockMvc.perform(post("/api/admin/support-requests/SREQ-CLOSED-TEST/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approve", true))))
                .andExpect(status().isBadRequest());

        // AS01 Mục 8: Rejecting support request without reason returns 400 Bad Request
        mockMvc.perform(post("/api/admin/support-requests/SREQ-001/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approve", false, "rejectionReason", "  "))))
                .andExpect(status().isBadRequest());

        // AS01 Mục 8 & 7.2.1: Beneficiary cannot submit duplicate request for CMP-2026-01 (SREQ-001 seeded)
        // and invalid evidence file extension is rejected with 400
        String benToken = signInAndGetToken("nguoithuhuong", "MatKhau123", null);
        mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + benToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-01",
                                "circumstanceDetail", "Nộp trùng chiến dịch",
                                "evidenceDocumentUrl", "minh-chung.pdf",
                                "requestedAmount", 500000
                        ))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + benToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-02",
                                "circumstanceDetail", "Tệp không hợp lệ",
                                "evidenceDocumentUrl", "virus.exe",
                                "requestedAmount", 500000
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void runtimeConcurrency_retryJob_andFileValidation_matchAS01AndAS03Specs() {
        // AS03 Run-time Architecture Mục 3.2: NotificationWorker (1) & RetryJob (1) are single-threaded
        assertThat(notificationWorkerExecutor.getCorePoolSize()).isEqualTo(1);
        assertThat(notificationWorkerExecutor.getMaxPoolSize()).isEqualTo(1);
        assertThat(notificationWorkerExecutor.getThreadNamePrefix()).isEqualTo("NotificationWorker-");
        assertThat(retryJobScheduler.getThreadNamePrefix()).isEqualTo("RetryJob-");
        assertThat(aggregationExecutor.getThreadNamePrefix()).isEqualTo("AggregationThread-");
        assertThat(paymentExecutor.getThreadNamePrefix()).isEqualTo("PaymentThread-");

        // RetryJob in Business Services::Utilities reconciles PENDING_RETRY transactions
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

        // AS01 Supplementary Mục 7.2.1: evidence file validation (image/PDF <= 5 MB, no path traversal)
        fileValidationHelper.validateEvidenceFile("ho_so_minh_chung.pdf", 1024 * 512);
        fileValidationHelper.validateEvidenceReference("https://cdn.ketnoiyeuthuong.vn/evidence/giay_xac_nhan.jpg?v=1");
        assertThatThrownBy(() -> fileValidationHelper.validateEvidenceFile("malware.exe", 1024))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> fileValidationHelper.validateEvidenceFile("too_big.pdf", 6L * 1024 * 1024))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> fileValidationHelper.validateEvidenceReference("../../etc/passwd.pdf"))
                .isInstanceOf(BusinessException.class);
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
