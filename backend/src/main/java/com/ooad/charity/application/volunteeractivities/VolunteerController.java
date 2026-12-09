package com.ooad.charity.application.volunteeractivities;

import com.ooad.charity.application.volunteeractivities.dto.*;
import com.ooad.charity.application.volunteeractivities.service.VolunteerService;
import com.ooad.charity.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * VolunteerController — Application::VolunteerActivities (UC 2.7, 2.8, 2.9, 2.15).
 * Sở hữu: Mảng 4.
 */
@RestController
@RequestMapping("/api/volunteers")
@RequiredArgsConstructor
public class VolunteerController {

    private final VolunteerService volunteerService;

    // ---------- UC 2.7: Đăng ký tham gia chiến dịch ----------

    @GetMapping("/campaigns/open")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<List<OpenVolunteerCampaignDTO>> loadOpenVolunteerCampaigns(Authentication auth) {
        return ApiResponse.ok(volunteerService.loadOpenVolunteerCampaigns(auth.getName()));
    }

    @GetMapping("/registrations/prepare")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<PrepareRegistrationDTO> prepareRegistrationForm(
            Authentication auth,
            @RequestParam String campaignId
    ) {
        return ApiResponse.ok(volunteerService.prepareRegistrationForm(auth.getName(), campaignId));
    }

    @PostMapping("/registrations")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<VolunteerRegistrationDetailDTO> submitRegistration(
            Authentication auth,
            @Valid @RequestBody SubmitRegistrationRequest req
    ) {
        return ApiResponse.ok("Gửi đơn đăng ký tình nguyện thành công.",
                volunteerService.submitRegistration(auth.getName(), req));
    }

    // ---------- UC 2.8: Xem danh sách chiến dịch đã đăng ký ----------

    @GetMapping("/registrations/my")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<List<VolunteerRegistrationDetailDTO>> getRegisteredCampaigns(Authentication auth) {
        return ApiResponse.ok(volunteerService.getRegisteredCampaigns(auth.getName()));
    }

    @GetMapping("/registrations/{registrationId}")
    @PreAuthorize("hasAnyRole('VOLUNTEER', 'ADMIN')")
    public ApiResponse<VolunteerRegistrationDetailDTO> getRegistrationDetail(
            Authentication auth,
            @PathVariable String registrationId
    ) {
        boolean isAdmin = hasRole(auth, "ROLE_ADMIN");
        return ApiResponse.ok(volunteerService.getRegistrationDetail(auth.getName(), isAdmin, registrationId));
    }

    // ---------- UC 2.9: Xem lịch sử tham gia ----------

    @GetMapping("/participations/my")
    @PreAuthorize("hasRole('VOLUNTEER')")
    public ApiResponse<List<VolunteerParticipationDetailDTO>> getParticipationHistory(Authentication auth) {
        return ApiResponse.ok(volunteerService.getParticipationHistory(auth.getName()));
    }

    @GetMapping("/participations/{participationId}")
    @PreAuthorize("hasAnyRole('VOLUNTEER', 'ADMIN')")
    public ApiResponse<VolunteerParticipationDetailDTO> getParticipationDetail(
            Authentication auth,
            @PathVariable String participationId
    ) {
        boolean isAdmin = hasRole(auth, "ROLE_ADMIN");
        return ApiResponse.ok(volunteerService.getParticipationDetail(auth.getName(), isAdmin, participationId));
    }

    @PostMapping("/participations/{participationId}/complete")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<VolunteerParticipationDetailDTO> markParticipationCompleted(
            Authentication auth,
            @PathVariable String participationId
    ) {
        return ApiResponse.ok("Đã xác nhận hoàn thành hoạt động tình nguyện.",
                volunteerService.markParticipationCompleted(auth.getName(), participationId));
    }

    // ---------- UC 2.15: Duyệt đăng ký tham gia chiến dịch ----------

    @GetMapping("/registrations/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<VolunteerRegistrationDetailDTO>> listRegistrationsForAdmin(
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(volunteerService.listRegistrationsForAdmin(status));
    }

    @PostMapping("/registrations/{registrationId}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<VolunteerRegistrationDetailDTO> approveVolunteerRegistration(
            Authentication auth,
            @PathVariable String registrationId
    ) {
        return ApiResponse.ok("Đã chấp thuận đơn đăng ký tình nguyện viên.",
                volunteerService.approveVolunteerRegistration(auth.getName(), registrationId));
    }

    @PostMapping("/registrations/{registrationId}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<VolunteerRegistrationDetailDTO> rejectVolunteerRegistration(
            Authentication auth,
            @PathVariable String registrationId,
            @Valid @RequestBody RejectRegistrationRequest req
    ) {
        return ApiResponse.ok("Đã từ chối đơn đăng ký tình nguyện viên.",
                volunteerService.rejectVolunteerRegistration(auth.getName(), registrationId, req.getRejectionReason()));
    }

    /** Giữ tương thích ngược endpoint /review của Phase 0. */
    @PostMapping("/registrations/{registrationId}/review")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<VolunteerRegistrationDetailDTO> reviewRegistration(
            Authentication auth,
            @PathVariable String registrationId,
            @RequestBody ReviewDecisionRequest req
    ) {
        if (req.isApprove()) {
            return approveVolunteerRegistration(auth, registrationId);
        }
        return ApiResponse.ok("Đã từ chối đơn đăng ký tình nguyện viên.",
                volunteerService.rejectVolunteerRegistration(auth.getName(), registrationId, req.getRejectionReason()));
    }

    private boolean hasRole(Authentication auth, String authority) {
        return auth.getAuthorities().stream().anyMatch(a -> authority.equals(a.getAuthority()));
    }

    @Data
    public static class ReviewDecisionRequest {
        private boolean approve;
        private String rejectionReason;
    }
}
