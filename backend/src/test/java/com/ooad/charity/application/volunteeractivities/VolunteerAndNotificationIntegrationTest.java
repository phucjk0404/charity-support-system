package com.ooad.charity.application.volunteeractivities;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ooad.charity.domain.user.Notification;
import com.ooad.charity.domain.volunteeractivity.VolunteerRegistration;
import com.ooad.charity.external.interfaces.INotificationSystem;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.VolunteerActivityDB;
import com.ooad.charity.persistence.repo.NotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration Test cho toàn bộ Mảng 4: UC 2.7, 2.8, 2.9, 2.15, 2.19 (chạy tự động trên H2 + GitHub Actions CI).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class VolunteerAndNotificationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CampaignDB campaignDB;

    @Autowired
    private VolunteerActivityDB volunteerActivityDB;

    @Autowired
    private NotificationRepository notificationRepository;

    @MockBean
    private INotificationSystem notificationSystem;

    @BeforeEach
    void setupMocks() {
        when(notificationSystem.sendNotification(any(), any())).thenReturn(true);
    }

    @Test
    @WithMockUser(username = "ACC-VOL-01", roles = {"VOLUNTEER"})
    void uc27_and_uc28_registerAndViewRegisteredCampaigns() throws Exception {
        // 1. Tải DS chiến dịch mở tuyển (UC 2.7)
        mockMvc.perform(get("/api/volunteers/campaigns/open"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").isArray());

        // 2. Đăng ký tham gia CMP-2026-02 thành công
        String body = """
                {
                  "campaignId": "CMP-2026-02",
                  "skills": "Sơ cứu y tế, Hậu cần",
                  "availability": "Thứ 7 và Chủ nhật",
                  "note": "Sẵn sàng đi thực địa Quảng Bình"
                }
                """;
        MvcResult createRes = mockMvc.perform(post("/api/volunteers/registrations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.campaignName").isNotEmpty())
                .andReturn();

        JsonNode root = objectMapper.readTree(createRes.getResponse().getContentAsString());
        String regId = root.path("data").path("registrationId").asText();

        // 3. Đăng ký trùng cùng chiến dịch -> 409 Conflict
        mockMvc.perform(post("/api/volunteers/registrations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());

        // 4. Đăng ký chiến dịch đã hoàn thành (CMP-2026-04) -> 400 Bad Request
        String closedBody = """
                {
                  "campaignId": "CMP-2026-04",
                  "skills": "Hậu cần",
                  "availability": "Cuối tuần"
                }
                """;
        mockMvc.perform(post("/api/volunteers/registrations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(closedBody))
                .andExpect(status().isBadRequest());

        // 5. Xem DS đã đăng ký & xem chi tiết (UC 2.8)
        mockMvc.perform(get("/api/volunteers/registrations/my"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].campaignName").isNotEmpty());

        mockMvc.perform(get("/api/volunteers/registrations/" + regId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.registrationId").value(regId));
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc215_approveRegistration_incrementsVolunteers_createsParticipation_andSendsNotification() throws Exception {
        int beforeApproved = campaignDB.getCampaignById("CMP-2026-01").orElseThrow().getApprovedVolunteers();

        // Duyệt đơn mẫu VREG-001 (từ V2__seed_data.sql)
        mockMvc.perform(post("/api/volunteers/registrations/VREG-001/approve"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("APPROVED"));

        int afterApproved = campaignDB.getCampaignById("CMP-2026-01").orElseThrow().getApprovedVolunteers();
        assertThat(afterApproved).isEqualTo(beforeApproved + 1);

        // Chống duyệt trùng lần 2 -> 409 Conflict
        mockMvc.perform(post("/api/volunteers/registrations/VREG-001/approve"))
                .andExpect(status().isConflict());

        // Kiểm tra Notification bất đồng bộ đã được chuyển sang SENT (UC 2.19)
        Notification sent = awaitNotificationMatching("ACC-VOL-01", "đã được chấp thuận", "SENT");
        assertThat(sent).isNotNull();
        assertThat(sent.getDeliveryStatus()).isEqualTo("SENT");
        assertThat(sent.getSentAt()).isNotNull();
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc215_rejectWithoutReason_returns400() throws Exception {
        mockMvc.perform(post("/api/volunteers/registrations/VREG-001/reject")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rejectionReason\": \"   \"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc215_approveRegistrationOnCompletedCampaign_returns400() throws Exception {
        volunteerActivityDB.saveRegistration(VolunteerRegistration.builder()
                .registrationId("VREG-CLOSED-TEST")
                .campaignId("CMP-2026-04")
                .volunteerId("ACC-VOL-01")
                .note("Kiểm thử chiến dịch đã hoàn thành")
                .registeredAt(java.time.LocalDateTime.now())
                .reviewStatus("PENDING")
                .build());

        mockMvc.perform(post("/api/volunteers/registrations/VREG-CLOSED-TEST/approve"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "ACC-VOL-01", roles = {"VOLUNTEER"})
    void uc219_getMyNotifications_returnsOk() throws Exception {
        mockMvc.perform(get("/api/notifications/my"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    @WithMockUser(username = "ACC-ADMIN-01", roles = {"ADMIN"})
    void uc215_rejectAndUc219_pendingRetryRecovery() throws Exception {
        // Tạo đơn mới trên CMP-2026-03 bằng cách giả lập TNV rồi Admin từ chối khi SMTP đang lỗi
        when(notificationSystem.sendNotification(any(), any())).thenReturn(false);

        MvcResult regRes = mockMvc.perform(post("/api/volunteers/registrations")
                        .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
                                .user("ACC-VOL-01").roles("VOLUNTEER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "campaignId": "CMP-2026-03",
                                  "skills": "Truyền thông",
                                  "availability": "Chiều thứ 6",
                                  "note": "Test từ chối và retry thông báo"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();

        String regId = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .path("data").path("registrationId").asText();

        // Admin từ chối có lý do -> trạng thái REJECTED, thông báo lưu PENDING_RETRY do SMTP lỗi
        mockMvc.perform(post("/api/volunteers/registrations/" + regId + "/reject")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rejectionReason\": \"Chưa phù hợp khung giờ khám sàng lọc\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewStatus").value("REJECTED"));

        Notification failedNoti = awaitNotificationMatching("ACC-VOL-01", "chưa được chấp thuận", "PENDING_RETRY");
        assertThat(failedNoti).isNotNull();
        assertThat(failedNoti.getDeliveryStatus()).isEqualTo("PENDING_RETRY");

        // SMTP phục hồi -> Admin bấm retry -> chuyển thành SENT
        when(notificationSystem.sendNotification(any(), any())).thenReturn(true);
        mockMvc.perform(post("/api/notifications/" + failedNoti.getNotificationId() + "/retry"))
                .andExpect(status().isOk());

        Notification recovered = awaitNotificationById(failedNoti.getNotificationId(), "SENT");
        assertThat(recovered).isNotNull();
        assertThat(recovered.getDeliveryStatus()).isEqualTo("SENT");
    }

    private Notification awaitNotificationMatching(
            String accountId,
            String titleKeyword,
            String expectedStatus
    ) throws InterruptedException {
        for (int i = 0; i < 60; i++) {
            List<Notification> list = notificationRepository.findByRecipientAccountIdOrderByCreatedAtDesc(accountId);
            for (Notification n : list) {
                if (n.getTitle() != null
                        && n.getTitle().toLowerCase().contains(titleKeyword.toLowerCase())
                        && expectedStatus.equals(n.getDeliveryStatus())) {
                    return n;
                }
            }
            Thread.sleep(50);
        }
        return null;
    }

    private Notification awaitNotificationById(String notificationId, String expectedStatus) throws InterruptedException {
        for (int i = 0; i < 60; i++) {
            Notification n = notificationRepository.findById(notificationId).orElse(null);
            if (n != null && expectedStatus.equals(n.getDeliveryStatus())) {
                return n;
            }
            Thread.sleep(50);
        }
        return notificationRepository.findById(notificationId).orElse(null);
    }
}
