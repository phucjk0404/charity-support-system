package com.ooad.charity.application.adminactivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration Test cho UC 2.4 (Tra cứu chiến dịch) & UC 2.16 (Quản lý chiến dịch) trên H2 + Flyway.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class CampaignIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    // ==================== UC 2.4: Tra cứu chiến dịch (Public) ====================

    @Test
    void uc24_publicSearchFilterOverviewAndDetail() throws Exception {
        // 1. Tra cứu công khai không cần đăng nhập
        mockMvc.perform(get("/api/campaigns"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(4)));

        // 2. Lọc theo từ khóa trên tên / địa điểm / đối tượng thụ hưởng
        mockMvc.perform(get("/api/campaigns")
                        .param("keyword", "Tây Bắc")
                        .param("status", "OPEN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].campaignId").value("CMP-2026-01"));

        // Tìm theo đối tượng thụ hưởng (targetBeneficiaryGroup)
        mockMvc.perform(get("/api/campaigns")
                        .param("keyword", "tim bẩm sinh"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].campaignId").value("CMP-2026-03"));

        // 3. Lọc theo danh mục + trạng thái COMPLETED
        mockMvc.perform(get("/api/campaigns")
                        .param("category", "Cơ sở hạ tầng")
                        .param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].campaignId").value("CMP-2026-04"));

        // 4. Luồng thay thế: không tìm thấy chiến dịch phù hợp -> mảng rỗng []
        mockMvc.perform(get("/api/campaigns")
                        .param("keyword", "KHONG-TON-TAI-XYZ-999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());

        // 5. Số liệu tổng hợp minh bạch & danh mục
        mockMvc.perform(get("/api/campaigns/overview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalCampaigns").value(org.hamcrest.Matchers.greaterThanOrEqualTo(4)))
                .andExpect(jsonPath("$.data.categories").isArray());

        mockMvc.perform(get("/api/campaigns/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray());

        // 6. Xem chi tiết chiến dịch kèm sao kê thu - chi minh bạch
        mockMvc.perform(get("/api/campaigns/CMP-2026-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaignId").value("CMP-2026-01"))
                .andExpect(jsonPath("$.data.donations").isArray())
                .andExpect(jsonPath("$.data.donations[0].donorName").value("Trần Minh Quang"))
                .andExpect(jsonPath("$.data.expenses").isArray())
                .andExpect(jsonPath("$.data.expenses[0].recordedBy").value("Phạm Thị Mai Anh"));

        // 7. Chiến dịch không tồn tại -> 404 Not Found
        mockMvc.perform(get("/api/campaigns/CMP-NOT-FOUND"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    // ==================== UC 2.16: Quản lý chiến dịch (Admin RBAC) ====================

    @Test
    @WithMockUser(username = "ACC-DONOR-01", roles = {"DONOR"})
    void uc216_nonAdminCannotAccessAdminCampaignEndpoints() throws Exception {
        mockMvc.perform(get("/api/admin/campaigns"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/campaigns/CMP-2026-01/close"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc216_fullLifecycle_createUpdateOptimisticLockAndClose() throws Exception {
        // 1. Tạo chiến dịch mới thành công (hỗ trợ cả định dạng YYYY-MM-DD và ISO LocalDateTime)
        String createPayload = """
                {
                  "campaignName": "Xuân Yêu Thương — Quà Tết Vùng Cao 2027",
                  "category": "An sinh cộng đồng",
                  "location": "Cao Bằng & Bắc Kạn",
                  "targetBeneficiaryGroup": "Hộ nghèo và trẻ em vùng sâu",
                  "description": "Trao tặng 500 phần quà Tết gồm gạo, nhu yếu phẩm và tiền mặt cho các hộ khó khăn.",
                  "targetAmount": 200000000,
                  "maxVolunteers": 30,
                  "startDate": "2026-12-20T00:00:00",
                  "endDate": "2027-01-31T23:59:59",
                  "acceptingDonations": true,
                  "acceptingVolunteers": true,
                  "acceptingSupportRequests": true
                }
                """;

        MvcResult createdRes = mockMvc.perform(post("/api/admin/campaigns")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("OPEN"))
                .andExpect(jsonPath("$.data.collectedAmount").value(0))
                .andExpect(jsonPath("$.data.approvedVolunteers").value(0))
                .andReturn();

        JsonNode createdData = objectMapper.readTree(createdRes.getResponse().getContentAsString()).path("data");
        String campaignId = createdData.path("campaignId").asText();
        int initialVersion = createdData.path("version").asInt();
        assertThat(campaignId).startsWith("CMP-");

        // 2. Admin xem danh sách & chi tiết
        mockMvc.perform(get("/api/admin/campaigns").param("keyword", "Xuân Yêu Thương"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].campaignId").value(campaignId));

        mockMvc.perform(get("/api/admin/campaigns/" + campaignId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaignId").value(campaignId));

        // 3. Cập nhật thành công kèm kiểm tra version khóa lạc quan
        String updatePayload = """
                {
                  "campaignName": "Xuân Yêu Thương 2027 — Mở Rộng Quy Mô",
                  "targetAmount": 250000000,
                  "maxVolunteers": 45,
                  "targetBeneficiaryGroup": "Hộ nghèo, người cao tuổi và trẻ em vùng cao",
                  "acceptingSupportRequests": false,
                  "version": %d
                }
                """.formatted(initialVersion);

        mockMvc.perform(put("/api/admin/campaigns/" + campaignId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaignName").value("Xuân Yêu Thương 2027 — Mở Rộng Quy Mô"))
                .andExpect(jsonPath("$.data.maxVolunteers").value(45))
                .andExpect(jsonPath("$.data.acceptingSupportRequests").value(false));

        // 4. Cập nhật với version cũ (stale optimistic lock) -> 409 Conflict
        mockMvc.perform(put("/api/admin/campaigns/" + campaignId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignName": "Cập nhật xung đột phiên bản",
                                  "version": %d
                                }
                                """.formatted(initialVersion)))
                .andExpect(status().isConflict());

        // 5. Đóng chiến dịch (CLOSED) -> tắt cả 3 cờ tiếp nhận
        mockMvc.perform(post("/api/admin/campaigns/" + campaignId + "/close"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CLOSED"))
                .andExpect(jsonPath("$.data.acceptingDonations").value(false))
                .andExpect(jsonPath("$.data.acceptingVolunteers").value(false))
                .andExpect(jsonPath("$.data.acceptingSupportRequests").value(false));

        // 6. Không cho cập nhật chiến dịch đã đóng -> 409 Conflict (UC 2.16.3)
        mockMvc.perform(put("/api/admin/campaigns/" + campaignId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"campaignName\": \"Thử sửa chiến dịch đã đóng\"}"))
                .andExpect(status().isConflict());

        // 7. Không cho đóng lại chiến dịch đã kết thúc -> 409 Conflict
        mockMvc.perform(post("/api/admin/campaigns/" + campaignId + "/close"))
                .andExpect(status().isConflict());
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc216_validationRules_datesQuotaAndCompletedCampaignImmutable() throws Exception {
        // 1. Thời gian kết thúc sớm hơn thời gian bắt đầu -> 400 Bad Request
        mockMvc.perform(post("/api/admin/campaigns")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignName": "Chiến dịch sai ngày",
                                  "category": "Y tế & Sức khỏe",
                                  "location": "Hà Nội",
                                  "targetBeneficiaryGroup": "Bệnh nhân khó khăn",
                                  "description": "Kiểm thử ràng buộc ngày",
                                  "targetAmount": 100000000,
                                  "maxVolunteers": 10,
                                  "startDate": "2027-05-01T00:00:00",
                                  "endDate": "2027-04-01T00:00:00"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 2. Bỏ trống trường bắt buộc & mục tiêu tài chính <= 0 -> 400 Bad Request
        mockMvc.perform(post("/api/admin/campaigns")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignName": "   ",
                                  "category": "Y tế & Sức khỏe",
                                  "location": "Hà Nội",
                                  "targetBeneficiaryGroup": "Bệnh nhân",
                                  "description": "Mô tả",
                                  "targetAmount": 0,
                                  "maxVolunteers": 5,
                                  "startDate": "2027-01-01",
                                  "endDate": "2027-02-01"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 3. Hạ maxVolunteers nhỏ hơn số đã duyệt (CMP-2026-01 có 28 TNV đã duyệt) -> 400 Bad Request
        mockMvc.perform(put("/api/admin/campaigns/CMP-2026-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"maxVolunteers\": 10}"))
                .andExpect(status().isBadRequest());

        // 4. Chiến dịch đã COMPLETED (CMP-2026-04) chỉ được xem, không được sửa -> 409 Conflict
        mockMvc.perform(put("/api/admin/campaigns/CMP-2026-04")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"campaignName\": \"Không được phép sửa\"}"))
                .andExpect(status().isConflict());

        // 5. Đóng chiến dịch với tùy chọn COMPLETED
        MvcResult createForComplete = mockMvc.perform(post("/api/admin/campaigns")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignName": "Chiến dịch kiểm thử hoàn thành",
                                  "category": "Giáo dục & Trẻ em",
                                  "location": "Lào Cai",
                                  "targetBeneficiaryGroup": "Học sinh miền núi",
                                  "description": "Kiểm thử đóng chiến dịch ở trạng thái COMPLETED",
                                  "targetAmount": 50000000,
                                  "maxVolunteers": 0,
                                  "startDate": "2026-12-01",
                                  "endDate": "2026-12-31",
                                  "acceptingDonations": true,
                                  "acceptingVolunteers": false,
                                  "acceptingSupportRequests": true
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();

        String completeId = objectMapper.readTree(createForComplete.getResponse().getContentAsString())
                .path("data").path("campaignId").asText();

        mockMvc.perform(post("/api/admin/campaigns/" + completeId + "/close")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"COMPLETED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.acceptingDonations").value(false));
    }
}
