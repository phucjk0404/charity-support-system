package com.ooad.charity.application.beneficiaryactivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.persistence.UserDB;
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
 * Integration tests for UC 2.10, 2.11, 2.12, 2.14 (+ UC 2.19 async notification):
 * - Open support campaigns exclude closed/completed campaigns
 * - Submit support request blocks duplicate PENDING/APPROVED requests (409) and invalid evidence (400)
 * - Beneficiary list & detail endpoints enrich campaignName and enforce owner/admin RBAC (403)
 * - Admin review enforces status filter, mandatory rejection reason (400), optimistic lock @Version (409),
 *   budget guard (400), prevents re-review (409), creates SupportReceipt & Notification (UC 2.19)
 * - Support history & receipt detail expose approved receipts and enforce owner/admin/accountant RBAC (403)
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class SupportWorkflowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserDB userDB;

    private String loginAs(String username, String password, String otp) throws Exception {
        Map<String, Object> body = otp == null
                ? Map.of("username", username, "password", password)
                : Map.of("username", username, "password", password, "otp", otp);
        MvcResult result = mockMvc.perform(post("/api/auth/signin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }

    @Test
    void fullSupportLifecycleFromSubmissionToApprovalReceiptAndNotification() throws Exception {
        // Create two dedicated beneficiaries to isolate state from seed SREQ-001
        MvcResult b1Res = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "ben_workflow_01",
                                "password", "Charity2026",
                                "fullName", "Nguyen Thi Lan",
                                "email", "ben.wf01@charity.vn",
                                "phoneNumber", "0933000101",
                                "role", "BENEFICIARY",
                                "address", "Huyen Muong Te, Lai Chau"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String ben1AccountId = objectMapper.readTree(b1Res.getResponse().getContentAsString())
                .path("data").path("accountId").asText();

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "ben_workflow_02",
                                "password", "Charity2026",
                                "fullName", "Tran Van Binh",
                                "email", "ben.wf02@charity.vn",
                                "phoneNumber", "0933000102",
                                "role", "BENEFICIARY"
                        ))))
                .andExpect(status().isOk());

        String ben1Token = loginAs("ben_workflow_01", "Charity2026", null);
        String ben2Token = loginAs("ben_workflow_02", "Charity2026", null);
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        // 1) UC 2.10: open support campaigns exclude CMP-2026-04 (COMPLETED)
        MvcResult openRes = mockMvc.perform(get("/api/support/campaigns/open")
                        .header("Authorization", "Bearer " + ben1Token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(openRes.getResponse().getContentAsString())
                .contains("CMP-2026-02")
                .doesNotContain("CMP-2026-04");

        // 2) UC 2.10: submit support request on CMP-2026-02
        MvcResult submitRes = mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + ben1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-02",
                                "circumstanceDetail", "Nha bi toc mai sau bao, can kinh phi sua chua",
                                "evidenceDocumentUrl", "xac-nhan-dia-phuong.pdf",
                                "requestedAmount", 4500000
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.campaignName", not(emptyOrNullString())))
                .andReturn();
        JsonNode submitted = objectMapper.readTree(submitRes.getResponse().getContentAsString()).path("data");
        String requestId = submitted.path("requestId").asText();
        int version = submitted.path("version").asInt();

        // Duplicate PENDING request on same campaign -> 409 Conflict
        mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + ben1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-02",
                                "circumstanceDetail", "Gui trung lan 2",
                                "evidenceDocumentUrl", "xac-nhan-2.pdf",
                                "requestedAmount", 2000000
                        ))))
                .andExpect(status().isConflict());

        // 3) UC 2.11: beneficiary sees own list & detail; another beneficiary gets 403
        mockMvc.perform(get("/api/support/requests/my")
                        .header("Authorization", "Bearer " + ben1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].requestId").value(requestId))
                .andExpect(jsonPath("$.data[0].campaignName", not(emptyOrNullString())));

        mockMvc.perform(get("/api/support/requests/" + requestId)
                        .header("Authorization", "Bearer " + ben1Token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/support/requests/" + requestId)
                        .header("Authorization", "Bearer " + ben2Token))
                .andExpect(status().isForbidden());

        // 4) UC 2.14: admin filters by status=PENDING and inspects detail
        mockMvc.perform(get("/api/admin/support-requests")
                        .param("status", "PENDING")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].requestId", hasItem(requestId)));

        mockMvc.perform(get("/api/admin/support-requests/" + requestId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.beneficiaryName").value("Nguyen Thi Lan"));

        // Stale @Version -> 409 Conflict
        mockMvc.perform(post("/api/admin/support-requests/" + requestId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "approve", true,
                                "version", version + 99
                        ))))
                .andExpect(status().isConflict());

        // Approve request -> creates SupportReceipt + triggers UC 2.19 Notification
        int notifBefore = userDB.getNotificationsByRecipient(ben1AccountId).size();
        mockMvc.perform(post("/api/admin/support-requests/" + requestId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "approve", true,
                                "version", version
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("APPROVED"));

        // Re-reviewing already approved request -> 409 Conflict
        mockMvc.perform(post("/api/admin/support-requests/" + requestId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "approve", false,
                                "rejectionReason", "Muon sua ket qua"
                        ))))
                .andExpect(status().isConflict());

        // Verify UC 2.19 Notification was persisted for beneficiary
        assertThat(userDB.getNotificationsByRecipient(ben1AccountId).size()).isGreaterThan(notifBefore);

        // 5) UC 2.12: beneficiary sees receipt in history & detail; other beneficiary gets 403
        MvcResult histRes = mockMvc.perform(get("/api/support/history/my")
                        .header("Authorization", "Bearer " + ben1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].requestId").value(requestId))
                .andExpect(jsonPath("$.data[0].campaignName", not(emptyOrNullString())))
                .andReturn();
        String receiptId = objectMapper.readTree(histRes.getResponse().getContentAsString())
                .path("data").get(0).path("receiptId").asText();

        mockMvc.perform(get("/api/support/history/" + receiptId)
                        .header("Authorization", "Bearer " + ben1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.receiptId").value(receiptId));

        mockMvc.perform(get("/api/support/history/" + receiptId)
                        .header("Authorization", "Bearer " + ben2Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectWithoutReasonFails400AndExceedingBudgetFails400() throws Exception {
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "ben_workflow_03",
                                "password", "Charity2026",
                                "fullName", "Le Minh Quan",
                                "email", "ben.wf03@charity.vn",
                                "phoneNumber", "0933000103",
                                "role", "BENEFICIARY"
                        ))))
                .andExpect(status().isOk());

        String ben3Token = loginAs("ben_workflow_03", "Charity2026", null);
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        // Submit request exceeding CMP-2026-03 collectedAmount (345,000,000)
        MvcResult submitRes = mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + ben3Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-03",
                                "circumstanceDetail", "De nghi vuot ngan sach chien dich",
                                "evidenceDocumentUrl", "benh-an.pdf",
                                "requestedAmount", 900000000
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String reqId = objectMapper.readTree(submitRes.getResponse().getContentAsString())
                .path("data").path("requestId").asText();

        // Approve exceeding collected funds -> 400 Bad Request
        mockMvc.perform(post("/api/admin/support-requests/" + reqId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approve", true))))
                .andExpect(status().isBadRequest());

        // Reject without reason -> 400 Bad Request
        mockMvc.perform(post("/api/admin/support-requests/" + reqId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approve", false, "rejectionReason", ""))))
                .andExpect(status().isBadRequest());

        // Reject with reason -> 200 OK
        mockMvc.perform(post("/api/admin/support-requests/" + reqId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "approve", false,
                                "rejectionReason", "Vuot qua han muc ngan sach chien dich"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("REJECTED"));

        // Resubmit after REJECTED MUST succeed with 200 OK (no HTTP 500 UNIQUE constraint crash!)
        mockMvc.perform(post("/api/support/requests")
                        .header("Authorization", "Bearer " + ben3Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-03",
                                "circumstanceDetail", "Nop lai ho so voi muc de nghi hop ly sau khi bi tu choi",
                                "evidenceDocumentUrl", "benh-an-bo-sung.pdf",
                                "requestedAmount", 5000000
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("PENDING"));
    }
}
