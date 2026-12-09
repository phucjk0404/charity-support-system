package com.ooad.charity.application.volunteeractivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.volunteeractivity.VolunteerParticipation;
import com.ooad.charity.domain.volunteeractivity.VolunteerRegistration;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.VolunteerActivityDB;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * VolunteerController — Application::VolunteerActivities (UC 2.7, 2.8, 2.9, 2.15).
 * Sở hữu: Mảng 4.
 */
@RestController
@RequestMapping("/api/volunteers")
@RequiredArgsConstructor
public class VolunteerController {

    private final VolunteerActivityDB volunteerActivityDB;
    private final CampaignDB campaignDB;
    private final NotificationQueue notificationQueue;

    @PostMapping("/registrations")
    @PreAuthorize("hasRole('VOLUNTEER')")
    @Transactional
    public ApiResponse<VolunteerRegistration> register(
            Authentication auth,
            @Valid @RequestBody RegisterVolunteerRequest req
    ) {
        Campaign campaign = campaignDB.getCampaignById(req.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        if (!"OPEN".equalsIgnoreCase(campaign.getStatus()) || !campaign.isAcceptingVolunteers()) {
            throw new BusinessException("Chiến dịch hiện không tuyển tình nguyện viên.");
        }
        if (campaign.getApprovedVolunteers() >= campaign.getMaxVolunteers()) {
            throw new BusinessException("Chiến dịch đã đủ chỉ tiêu tình nguyện viên.");
        }
        if (volunteerActivityDB.hasActiveRegistration(req.getCampaignId(), auth.getName())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Bạn đã đăng ký chiến dịch này trước đó.");
        }

        VolunteerRegistration registration = VolunteerRegistration.builder()
                .registrationId("VREG-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .campaignId(campaign.getCampaignId())
                .volunteerId(auth.getName())
                .note(req.getNote())
                .registeredAt(LocalDateTime.now())
                .reviewStatus("PENDING")
                .build();

        return ApiResponse.ok("Gửi đơn đăng ký tình nguyện thành công.",
                volunteerActivityDB.saveRegistration(registration));
    }

    @GetMapping("/registrations/my")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<List<VolunteerRegistration>> myRegistrations(Authentication auth) {
        return ApiResponse.ok(volunteerActivityDB.getRegistrationsByVolunteer(auth.getName()));
    }

    @GetMapping("/participations/my")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<List<VolunteerParticipation>> myParticipationHistory(Authentication auth) {
        return ApiResponse.ok(volunteerActivityDB.getParticipationsByVolunteer(auth.getName()));
    }

    @GetMapping("/registrations/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<VolunteerRegistration>> listPendingRegistrations() {
        return ApiResponse.ok(volunteerActivityDB.getPendingRegistrations());
    }

    @PostMapping("/registrations/{registrationId}/review")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ApiResponse<VolunteerRegistration> reviewRegistration(
            Authentication auth,
            @PathVariable String registrationId,
            @RequestBody ReviewDecisionRequest req
    ) {
        VolunteerRegistration reg = volunteerActivityDB.getRegistrationById(registrationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đăng ký."));
        if (!"PENDING".equalsIgnoreCase(reg.getReviewStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Đơn đăng ký đã được xét duyệt trước đó.");
        }

        LocalDateTime now = LocalDateTime.now();
        reg.setReviewedAt(now);
        reg.setReviewedBy(auth.getName());

        if (req.isApprove()) {
            Campaign campaign = campaignDB.getCampaignById(reg.getCampaignId()).orElseThrow();
            if (campaign.getApprovedVolunteers() >= campaign.getMaxVolunteers()) {
                throw new BusinessException("Chiến dịch đã đạt giới hạn số lượng tình nguyện viên.");
            }
            campaign.setApprovedVolunteers(campaign.getApprovedVolunteers() + 1);
            campaignDB.save(campaign);

            reg.setReviewStatus("APPROVED");
            volunteerActivityDB.saveParticipation(VolunteerParticipation.builder()
                    .participationId("VPART-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                    .registrationId(reg.getRegistrationId())
                    .campaignId(reg.getCampaignId())
                    .volunteerId(reg.getVolunteerId())
                    .approvedAt(now)
                    .participationStatus("ASSIGNED")
                    .build());
        } else {
            reg.setReviewStatus("REJECTED");
            reg.setRejectionReason(req.getRejectionReason());
        }

        VolunteerRegistration saved = volunteerActivityDB.saveRegistration(reg);

        // Phát thông báo bất đồng bộ sang NotificationProcess (UC 2.19)
        notificationQueue.enqueueReviewResult(
                saved.getVolunteerId(),
                req.isApprove() ? "Đơn tình nguyện đã được chấp thuận" : "Đơn tình nguyện chưa được chấp thuận",
                req.isApprove()
                        ? "Chúc mừng bạn đã được duyệt tham gia chiến dịch " + saved.getCampaignId()
                        : "Đơn đăng ký " + saved.getRegistrationId() + " bị từ chối. Lý do: " + req.getRejectionReason()
        );

        return ApiResponse.ok("Đã lưu kết quả xét duyệt.", saved);
    }

    @Data
    public static class RegisterVolunteerRequest {
        @NotBlank
        private String campaignId;
        private String note;
    }

    @Data
    public static class ReviewDecisionRequest {
        private boolean approve;
        private String rejectionReason;
    }
}
