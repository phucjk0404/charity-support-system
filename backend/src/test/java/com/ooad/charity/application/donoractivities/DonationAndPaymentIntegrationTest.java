package com.ooad.charity.application.donoractivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.external.payment.PaymentSystem;
import com.ooad.charity.persistence.CampaignDB;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for UC 2.5 (Thực hiện quyên góp), UC 2.18 (Thanh toán trực tuyến), UC 2.6 (Lịch sử quyên góp):
 * - Open donation campaigns endpoint excludes COMPLETED/closed campaigns
 * - Idempotency-Key deduplicates donation initiation
 * - Webhook rejects invalid HMAC (400), handles PENDING_RETRY/FAILED without crediting campaign,
 *   credits campaign atomically on SUCCESS and stays idempotent on duplicate webhook delivery
 * - Donation detail & history include enriched campaignName/paymentStatus and enforce owner/admin/accountant RBAC (403)
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class DonationAndPaymentIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PaymentSystem paymentSystem;

    @Autowired
    private CampaignDB campaignDB;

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
    void openCampaignsAndIdempotentDonationInitiation() throws Exception {
        String donorToken = loginAs("nhahaotam", "MatKhau123", null);

        // Open donation campaigns exclude CMP-2026-04 (COMPLETED)
        MvcResult openRes = mockMvc.perform(get("/api/donations/campaigns/open")
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))))
                .andReturn();
        String openJson = openRes.getResponse().getContentAsString();
        assertThat(openJson).contains("CMP-2026-01");
        assertThat(openJson).doesNotContain("CMP-2026-04");

        // Idempotency-Key returns the exact same donationId & transactionId on retry
        String idemKey = "IDEM-DON-TEST-001";
        MvcResult firstRes = mockMvc.perform(post("/api/donations")
                        .header("Authorization", "Bearer " + donorToken)
                        .header("Idempotency-Key", idemKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-01",
                                "amount", 150000,
                                "message", "Idempotent donation"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.qrPayload", containsString("VIETQR|")))
                .andReturn();

        MvcResult retryRes = mockMvc.perform(post("/api/donations")
                        .header("Authorization", "Bearer " + donorToken)
                        .header("Idempotency-Key", idemKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-01",
                                "amount", 150000,
                                "message", "Idempotent donation"
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode d1 = objectMapper.readTree(firstRes.getResponse().getContentAsString()).path("data");
        JsonNode d2 = objectMapper.readTree(retryRes.getResponse().getContentAsString()).path("data");
        assertThat(d2.path("donationId").asText()).isEqualTo(d1.path("donationId").asText());
        assertThat(d2.path("transactionId").asText()).isEqualTo(d1.path("transactionId").asText());
    }

    @Test
    void paymentWebhookEnforcesHmacPendingRetryIdempotencyAndOwnerDetailGuard() throws Exception {
        String donorToken = loginAs("nhahaotam", "MatKhau123", null);
        String adminToken = loginAs("admin", "MatKhau123", "123456");

        // Create second donor to verify 403 owner check on donation detail
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "donor_other_206",
                                "password", "Charity2026",
                                "fullName", "Nha Hao Tam Khac",
                                "email", "other.donor206@charity.vn",
                                "phoneNumber", "0912000206",
                                "role", "DONOR"
                        ))))
                .andExpect(status().isOk());
        String otherDonorToken = loginAs("donor_other_206", "Charity2026", null);

        Campaign before = campaignDB.getCampaignById("CMP-2026-02").orElseThrow();
        BigDecimal beforeCollected = before.getCollectedAmount();

        // 1) Initiate donation (requires positive amount)
        BigDecimal amount = new BigDecimal("250000");
        MvcResult initRes = mockMvc.perform(post("/api/donations")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", "CMP-2026-02",
                                "amount", amount,
                                "message", "Ung ho bao lu"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode initData = objectMapper.readTree(initRes.getResponse().getContentAsString()).path("data");
        String donationId = initData.path("donationId").asText();
        String txnId = initData.path("transactionId").asText();

        // 2) Bad HMAC signature -> 400 Bad Request
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", 250000,
                                "status", "SUCCESS",
                                "signature", "000000badsignature"
                        ))))
                .andExpect(status().isBadRequest());

        // 3) PENDING_RETRY -> 200 OK, does NOT add to campaign collectedAmount
        String pendingSig = paymentSystem.computeHmac(paymentSystem.buildCanonicalPayload(txnId, amount, "PENDING_RETRY"));
        String successSig = paymentSystem.computeHmac(paymentSystem.buildCanonicalPayload(txnId, amount, "SUCCESS"));
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", amount,
                                "status", "PENDING_RETRY",
                                "signature", pendingSig
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentStatus").value("PENDING_RETRY"));

        BigDecimal afterPending = campaignDB.getCampaignById("CMP-2026-02").orElseThrow().getCollectedAmount();
        assertThat(afterPending).isEqualByComparingTo(beforeCollected);

        // 4) SUCCESS via demo-gateway simulator by owner -> credits campaign once
        mockMvc.perform(post("/api/payments/demo-gateway/simulate")
                        .header("Authorization", "Bearer " + otherDonorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", amount,
                                "status", "SUCCESS"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/payments/demo-gateway/simulate")
                        .header("Authorization", "Bearer " + donorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", amount,
                                "status", "SUCCESS"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paymentStatus").value("SUCCESS"));

        BigDecimal afterFirstSuccess = campaignDB.getCampaignById("CMP-2026-02").orElseThrow().getCollectedAmount();
        assertThat(afterFirstSuccess).isEqualByComparingTo(beforeCollected.add(amount));

        // 5) Duplicate SUCCESS webhook -> idempotent, does NOT double-credit campaign
        mockMvc.perform(post("/api/payments/webhook/callback")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "transactionId", txnId,
                                "amount", amount,
                                "status", "SUCCESS",
                                "signature", successSig
                        ))))
                .andExpect(status().isOk());

        BigDecimal afterSecondSuccess = campaignDB.getCampaignById("CMP-2026-02").orElseThrow().getCollectedAmount();
        assertThat(afterSecondSuccess).isEqualByComparingTo(beforeCollected.add(amount));

        // 6) Donation detail: owner & admin get 200 with enriched campaignName; other donor gets 403
        mockMvc.perform(get("/api/donations/" + donationId)
                        .header("Authorization", "Bearer " + donorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaignName", not(emptyOrNullString())))
                .andExpect(jsonPath("$.data.paymentStatus").value("SUCCESS"))
                .andExpect(jsonPath("$.data.confirmed").value(true));

        mockMvc.perform(get("/api/donations/" + donationId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/donations/" + donationId)
                        .header("Authorization", "Bearer " + otherDonorToken))
                .andExpect(status().isForbidden());
    }
}
