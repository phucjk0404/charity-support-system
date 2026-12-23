package com.ooad.charity.application.useractivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Beneficiary;
import com.ooad.charity.domain.user.Volunteer;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuthSecurityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration tests covering UC 2.1 (Đăng nhập), UC 2.2 (Đăng ký tài khoản),
 * and UC 2.3 (Quên mật khẩu) strictly against AS03 Use Case Design.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class AuthUseCasesIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserDB userDB;

    @Autowired
    private AuthSecurityService authSecurityService;

    @Test
    void uc21_twoStepAdminOtpViaVerifyOtpEndpoint_andRejectsInvalidChallenge() throws Exception {
        // Step 1: POST /api/auth/login for ACCOUNTANT returns requireOtp + otpChallengeToken
        MvcResult step1 = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "ketoan",
                                "password", "MatKhau123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.requireOtp").value(true))
                .andExpect(jsonPath("$.data.accountId").value("ACC-ACC-01"))
                .andExpect(jsonPath("$.data.otpChallengeToken").isNotEmpty())
                .andReturn();

        JsonNode data1 = objectMapper.readTree(step1.getResponse().getContentAsString()).path("data");
        String challengeToken = data1.path("otpChallengeToken").asText();

        // Security check: otpChallengeToken MUST NOT bypass SecurityFilter as an access token -> 401
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + challengeToken))
                .andExpect(status().isUnauthorized());

        // Wrong OTP -> 401
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", "ACC-ACC-01",
                                "otpChallengeToken", challengeToken,
                                "otp", "000000"
                        ))))
                .andExpect(status().isUnauthorized());

        // Forged challenge token for another account -> 401
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", "ACC-ADMIN-01",
                                "otpChallengeToken", challengeToken,
                                "otp", "123456"
                        ))))
                .andExpect(status().isUnauthorized());

        // Valid OTP -> 200 with JWT
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", "ACC-ACC-01",
                                "otpChallengeToken", challengeToken,
                                "otp", "123456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.role").value("ACCOUNTANT"));
    }

    @Test
    void uc22_signUpCreatesVolunteerAndBeneficiaryProfiles_andBlocksPrivilegedRolesAndDuplicates() throws Exception {
        // Privileged role rejected -> 400
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "fakeadmin99",
                                "password", "StrongPass1",
                                "confirmPassword", "StrongPass1",
                                "fullName", "Fake Admin",
                                "email", "fakeadmin99@example.com",
                                "role", "ADMIN"
                        ))))
                .andExpect(status().isBadRequest());

        // Mismatched confirmPassword -> 400
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "mismatchuser",
                                "password", "StrongPass1",
                                "confirmPassword", "StrongPass2",
                                "fullName", "Mismatch User",
                                "email", "mismatch@example.com",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isBadRequest());

        // Volunteer registration creates both Account and Volunteer rows
        MvcResult volRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc22_volunteer",
                                "password", "VolPass123",
                                "confirmPassword", "VolPass123",
                                "fullName", "Nguyễn TNV Mới",
                                "email", "uc22.vol@example.com",
                                "phoneNumber", "0911223344",
                                "role", "VOLUNTEER",
                                "skills", "Sơ cứu, vận chuyển",
                                "availability", "Cuối tuần"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("VOLUNTEER"))
                .andReturn();

        String volId = objectMapper.readTree(volRes.getResponse().getContentAsString())
                .path("data").path("accountId").asText();
        Volunteer volProfile = userDB.getVolunteerById(volId).orElseThrow();
        assertThat(volProfile.getSkills()).isEqualTo("Sơ cứu, vận chuyển");

        // Beneficiary registration creates both Account and Beneficiary rows
        MvcResult benRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc22_beneficiary",
                                "password", "BenPass123",
                                "confirmPassword", "BenPass123",
                                "fullName", "Lê Thụ Hưởng Mới",
                                "email", "uc22.ben@example.com",
                                "phoneNumber", "0922334455",
                                "role", "BENEFICIARY",
                                "address", "Huyện Mèo Vạc, Hà Giang",
                                "circumstanceSummary", "Gia đình khó khăn sau bão"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("BENEFICIARY"))
                .andReturn();

        String benId = objectMapper.readTree(benRes.getResponse().getContentAsString())
                .path("data").path("accountId").asText();
        Beneficiary benProfile = userDB.getBeneficiaryById(benId).orElseThrow();
        assertThat(benProfile.getAddress()).isEqualTo("Huyện Mèo Vạc, Hà Giang");

        // Duplicate username -> 409 Conflict
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc22_volunteer",
                                "password", "VolPass123",
                                "fullName", "Trùng tên",
                                "email", "other@example.com",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isConflict());

        // Newly registered account can sign in immediately
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc22_volunteer",
                                "password", "VolPass123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
    }

    @Test
    void uc23_forgotPassword_verifiesContact_resetsPasswordAndRevokesOldSessions() throws Exception {
        // Create a dedicated user for UC 2.3 test
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc23_user",
                                "password", "OldPass123",
                                "fullName", "Người Dùng Khôi Phục",
                                "email", "uc23.user@example.com",
                                "phoneNumber", "0933445566",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isOk());

        // Sign in to obtain an active session token before password reset
        MvcResult loginRes = mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc23_user",
                                "password", "OldPass123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String oldJwt = objectMapper.readTree(loginRes.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        // Mismatched recovery contact -> 404
        mockMvc.perform(post("/api/auth/forgot-password/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "account", "uc23_user",
                                "recoveryContact", "wrong@example.com"
                        ))))
                .andExpect(status().isNotFound());

        // Valid verification using username + registered phoneNumber -> 200, code sent via email (NOT exposed in JSON)
        MvcResult verifyRes = mockMvc.perform(post("/api/auth/forgot-password/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "account", "uc23_user",
                                "recoveryContact", "0933445566"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountId").isNotEmpty())
                .andExpect(jsonPath("$.data.emailSent").value(true))
                .andExpect(jsonPath("$.data.recoveryToken").doesNotExist())
                .andReturn();

        JsonNode verifyData = objectMapper.readTree(verifyRes.getResponse().getContentAsString()).path("data");
        String accountId = verifyData.path("accountId").asText();
        String recoveryToken = authSecurityService.peekActiveRecoveryCodeForTesting(accountId);
        assertThat(recoveryToken).isNotBlank();

        // Weak password -> 400
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", accountId,
                                "recoveryToken", recoveryToken,
                                "newPassword", "12345678",
                                "confirmPassword", "12345678"
                        ))))
                .andExpect(status().isBadRequest());

        // Invalid/tampered recoveryToken -> 401
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", accountId,
                                "recoveryToken", "tampered.token.value",
                                "newPassword", "NewPass456",
                                "confirmPassword", "NewPass456"
                        ))))
                .andExpect(status().isUnauthorized());

        // Valid reset -> 200
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", accountId,
                                "recoveryToken", recoveryToken,
                                "newPassword", "NewPass456",
                                "confirmPassword", "NewPass456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resetSuccess").value(true));

        // Reusing the same one-time recovery code MUST fail -> 401
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "accountId", accountId,
                                "recoveryToken", recoveryToken,
                                "newPassword", "AnotherPass789",
                                "confirmPassword", "AnotherPass789"
                        ))))
                .andExpect(status().isUnauthorized());

        // Old session JWT must be revoked -> 401
        mockMvc.perform(get("/api/notifications/my")
                        .header("Authorization", "Bearer " + oldJwt))
                .andExpect(status().isUnauthorized());

        // Old password no longer works -> 401
        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc23_user",
                                "password", "OldPass123"
                        ))))
                .andExpect(status().isUnauthorized());

        // New password succeeds -> 200
        mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc23_user",
                                "password", "NewPass456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        // Locked account cannot recover password -> 423
        Account acc = userDB.getAccountById(accountId).orElseThrow();
        acc.setStatus("LOCKED");
        userDB.update(acc);

        mockMvc.perform(post("/api/auth/forgot-password/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "account", "uc23.user@example.com",
                                "recoveryContact", "uc23.user@example.com"
                        ))))
                .andExpect(status().isLocked());
    }
}
