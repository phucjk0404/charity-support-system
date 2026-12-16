package com.ooad.charity.application.accountantactivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration Test cho UC 2.17 (Lập báo cáo tài chính) & UC 2.20 (Tổng hợp dữ liệu thu, chi) trên H2 + Flyway.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class FinanceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CampaignDB campaignDB;

    @Autowired
    private FinanceDB financeDB;

    @Test
    @WithMockUser(username = "ACC-DONOR-01", roles = {"DONOR"})
    void rbac_nonAccountantCannotAccessFinanceEndpoints() throws Exception {
        mockMvc.perform(get("/api/finance/aggregation"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/finance/reports"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "ACC-ACC-01", roles = {"ACCOUNTANT"})
    void uc220_aggregationFiltersByCampaignAndDateRange_andExcludesUnconfirmedDonations() throws Exception {
        // Tạo 1 giao dịch quyên góp CHƯA xác nhận (confirmed = false) trong tháng 11/2026 để kiểm tra loại trừ (UC 3.20.3)
        PaymentTransaction pendingTx = campaignDB.savePaymentTransaction(PaymentTransaction.builder()
                .transactionId("TXN-UNCONFIRMED-FIN-01")
                .amount(new BigDecimal("99000000.00"))
                .paymentStatus("PENDING")
                .createdAt(LocalDateTime.of(2026, 11, 19, 10, 0))
                .updatedAt(LocalDateTime.of(2026, 11, 19, 10, 0))
                .build());
        campaignDB.saveDonation(Donation.builder()
                .donationId("DON-UNCONF-FIN-01")
                .campaignId("CMP-2026-01")
                .donorAccountId("ACC-DONOR-01")
                .transactionId(pendingTx.getTransactionId())
                .amount(new BigDecimal("99000000.00"))
                .message("Giao dịch chưa xác nhận — phải bị loại trừ")
                .donatedAt(LocalDateTime.of(2026, 11, 19, 10, 0))
                .confirmed(false)
                .build());

        // 1. Tổng hợp cho CMP-2026-01 trong tháng 11/2026: chỉ tính DON-20261101-01 (5M) & EXP-001 (112M)
        mockMvc.perform(get("/api/finance/aggregation")
                        .param("campaignId", "CMP-2026-01")
                        .param("fromDate", "2026-11-01")
                        .param("toDate", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.hasData").value(true))
                .andExpect(jsonPath("$.data.donationCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data.totalIncome").value(5000000))
                .andExpect(jsonPath("$.data.expenseCount").value(1))
                .andExpect(jsonPath("$.data.totalExpense").value(112000000))
                .andExpect(jsonPath("$.data.balanceDifference").value(-107000000))
                .andExpect(jsonPath("$.data.donations[0].donorName").value("Trần Minh Quang"))
                .andExpect(jsonPath("$.data.expenses[0].recordedByName").value("Phạm Thị Mai Anh"));

        // 2. Khoảng ngày không có dữ liệu (Alt 3.20.2.2.1) -> hasData = false, totals = 0
        mockMvc.perform(get("/api/finance/aggregation")
                        .param("campaignId", "ALL")
                        .param("fromDate", "2025-01-01")
                        .param("toDate", "2025-01-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasData").value(false))
                .andExpect(jsonPath("$.data.totalIncome").value(0))
                .andExpect(jsonPath("$.data.totalExpense").value(0));

        // 3. Ngày bắt đầu sau ngày kết thúc -> 400 Bad Request
        mockMvc.perform(get("/api/finance/aggregation")
                        .param("fromDate", "2026-12-31")
                        .param("toDate", "2026-11-01"))
                .andExpect(status().isBadRequest());

        // 4. Chiến dịch không tồn tại -> 404 Not Found
        mockMvc.perform(get("/api/finance/aggregation")
                        .param("campaignId", "CMP-KHONG-TON-TAI"))
                .andExpect(status().isNotFound());
    }

    @Test
    @WithMockUser(username = "ACC-ACC-01", roles = {"ACCOUNTANT"})
    void uc220_recordExpense_and_uc217_generateReportLinksJoinTablesAndExportsCsv() throws Exception {
        // 1. Ghi nhận khoản chi không hợp lệ (số tiền <= 0) -> 400 Bad Request
        mockMvc.perform(post("/api/finance/aggregation/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "CMP-2026-01",
                                  "amount": 0,
                                  "purpose": "Khoản chi không hợp lệ"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 2. Ghi nhận khoản chi hợp lệ trên CMP-2026-03 ngày 2026-12-05
        MvcResult expRes = mockMvc.perform(post("/api/finance/aggregation/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "CMP-2026-03",
                                  "amount": 45000000,
                                  "purpose": "Tài trợ ca phẫu thuật tim cho bệnh nhi số 01 (HĐ #PT-01)",
                                  "recordedAt": "2026-12-05T14:30:00"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaignId").value("CMP-2026-03"))
                .andExpect(jsonPath("$.data.amount").value(45000000))
                .andReturn();

        String newExpenseId = objectMapper.readTree(expRes.getResponse().getContentAsString())
                .path("data").path("expenseId").asText();
        assertThat(newExpenseId).startsWith("EXP-");

        // 3. Lập báo cáo với khoảng thời gian không hợp lệ (fromDate > toDate) -> 400 Bad Request
        mockMvc.perform(post("/api/finance/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "ALL",
                                  "fromDate": "2026-12-31",
                                  "toDate": "2026-11-01"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 4. Lập báo cáo cho khoảng ngày không có giao dịch (Alt 3.17.2.2.3) -> 400 Bad Request (không lưu báo cáo rỗng)
        mockMvc.perform(post("/api/finance/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "ALL",
                                  "fromDate": "2024-01-01",
                                  "toDate": "2024-01-31"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 5. Lập báo cáo hợp lệ cho toàn bộ chiến dịch (2026-11-01 -> 2026-12-31)
        MvcResult rptRes = mockMvc.perform(post("/api/finance/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "ALL",
                                  "fromDate": "2026-11-01",
                                  "toDate": "2026-12-31"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reportId").isNotEmpty())
                .andExpect(jsonPath("$.data.donationCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data.expenseCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.data.createdByName").value("Phạm Thị Mai Anh"))
                .andReturn();

        JsonNode rptData = objectMapper.readTree(rptRes.getResponse().getContentAsString()).path("data");
        String reportId = rptData.path("reportId").asText();

        // 6. Xác minh bảng trung gian N-N financial_report_donation & financial_report_expense đã được lưu thật
        assertThat(financeDB.getLinkedDonationIds(reportId)).contains("DON-20261101-01");
        assertThat(financeDB.getLinkedExpenseIds(reportId)).contains("EXP-001", "EXP-002", newExpenseId);

        // 7. Xem danh sách & xem chi tiết báo cáo đã lưu
        mockMvc.perform(get("/api/finance/reports"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].reportId").value(reportId));

        mockMvc.perform(get("/api/finance/reports/" + reportId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reportId").value(reportId))
                .andExpect(jsonPath("$.data.donations[*].donationId").value(org.hamcrest.Matchers.hasItem("DON-20261101-01")))
                .andExpect(jsonPath("$.data.expenses").isArray());

        // 8. Xuất CSV từ Backend thật (có UTF-8 BOM + chi tiết thu chi)
        MvcResult csvRes = mockMvc.perform(get("/api/finance/reports/" + reportId + "/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=" + reportId + ".csv"))
                .andReturn();

        String csvText = new String(csvRes.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);
        assertThat(csvText).startsWith("\uFEFFMaBaoCao");
        assertThat(csvText).contains(reportId, "DON-20261101-01", newExpenseId);
    }
}
