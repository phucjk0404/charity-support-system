package com.ooad.charity.application.adminactivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for UC 2.13 (Quản lý người dùng):
 * - RBAC 403 for non-admin
 * - Search/filter by keyword, role, status + detail with Volunteer/Beneficiary profile
 * - Update with duplicate-email 409, optimistic locking @Version 409, self-demote 400
 * - Toggle lock: self-lock 400, missing reason 400, lock invalidates active JWT immediately (401), unlock restores access
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class UserManagementIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAs(String username, String password, String otp) throws Exception {
        Map<String, Object> body = otp == null
                ? Map.of("username", username, "password", password)
                : Map.of("username", username, "password", password, "otp", otp);
        MvcResult result = mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.path("data").path("accessToken").asText();
    }

    @Test
    void nonAdminCannotAccessUserManagement() throws Exception {
        String donorToken = loginAs("nhahaotam", "MatKhau123", null);

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void searchFilterAndGetAccountDetailWithRoleProfile() throws Exception {
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        mockMvc.perform(get("/api/admin/users")
                        .param("role", "VOLUNTEER")
                        .param("status", "ACTIVE")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.data[0].role").value("VOLUNTEER"));

        mockMvc.perform(get("/api/admin/users/ACC-VOL-01")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountId").value("ACC-VOL-01"))
                .andExpect(jsonPath("$.data.skills").isNotEmpty());

        mockMvc.perform(get("/api/admin/users/ACC-BEN-01")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountId").value("ACC-BEN-01"))
                .andExpect(jsonPath("$.data.address").isNotEmpty());
    }

    @Test
    void updateAccountEnforcesDuplicateEmailAndOptimisticVersionLock() throws Exception {
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        // Create a dedicated test user via signup so we don't mutate seed accounts permanently
        MvcResult signUpRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc213_edit_user",
                                "password", "Charity2026",
                                "fullName", "Nguoi Dung 213",
                                "email", "uc213.edit@charity.vn",
                                "phoneNumber", "0912000213",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String accountId = objectMapper.readTree(signUpRes.getResponse().getContentAsString())
                .path("data").path("accountId").asText();

        // Duplicate email -> 409 Conflict
        mockMvc.perform(put("/api/admin/users/" + accountId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguoi Dung 213",
                                "email", "admin@ketnoiyeuthuong.vn",
                                "version", 0
                        ))))
                .andExpect(status().isConflict());

        // Valid update -> 200 OK and version increments to 1
        MvcResult updatedRes = mockMvc.perform(put("/api/admin/users/" + accountId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguoi Dung 213 Updated",
                                "email", "uc213.updated@charity.vn",
                                "phoneNumber", "0912999213",
                                "role", "VOLUNTEER",
                                "skills", "So cuu, hau can",
                                "availability", "Cuoi tuan",
                                "version", 0
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Nguoi Dung 213 Updated"))
                .andExpect(jsonPath("$.data.role").value("VOLUNTEER"))
                .andExpect(jsonPath("$.data.skills").value("So cuu, hau can"))
                .andReturn();
        int newVersion = objectMapper.readTree(updatedRes.getResponse().getContentAsString())
                .path("data").path("version").asInt();
        assertThat(newVersion).isGreaterThan(0);

        // Stale version (0) -> 409 Conflict
        mockMvc.perform(put("/api/admin/users/" + accountId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Stale Overwrite",
                                "version", 0
                        ))))
                .andExpect(status().isConflict());

        // Admin cannot self-demote -> 400 Bad Request
        mockMvc.perform(put("/api/admin/users/ACC-ADMIN-01")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "role", "DONOR"
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void toggleLockEnforcesRulesAndInvalidatesActiveSessionImmediately() throws Exception {
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        // Self-lock -> 400 Bad Request
        mockMvc.perform(post("/api/admin/users/ACC-ADMIN-01/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Tu khoa"))))
                .andExpect(status().isBadRequest());

        // Create dedicated target user and log them in
        MvcResult signUpRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "uc213_lock_user",
                                "password", "Charity2026",
                                "fullName", "Target Lock User",
                                "email", "uc213.lock@charity.vn",
                                "phoneNumber", "0912000214",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String targetId = objectMapper.readTree(signUpRes.getResponse().getContentAsString())
                .path("data").path("accountId").asText();

        String userToken = loginAs("uc213_lock_user", "Charity2026", null);

        // User's token currently works on authenticated endpoint
        mockMvc.perform(get("/api/donations/my-history")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk());

        // Locking without reason -> 400 Bad Request
        mockMvc.perform(post("/api/admin/users/" + targetId + "/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "   "))))
                .andExpect(status().isBadRequest());

        // Lock with valid reason -> 200 OK
        mockMvc.perform(post("/api/admin/users/" + targetId + "/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Vi pham quy dinh"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("LOCKED"))
                .andExpect(jsonPath("$.data.lockReason").value("Vi pham quy dinh"));

        // Existing user JWT is immediately rejected (401 Unauthorized)
        mockMvc.perform(get("/api/donations/my-history")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isUnauthorized());

        // Unlock -> 200 OK, status ACTIVE, can sign in again
        mockMvc.perform(post("/api/admin/users/" + targetId + "/toggle-lock")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        String newToken = loginAs("uc213_lock_user", "Charity2026", null);
        assertThat(newToken).isNotBlank();
    }
}
