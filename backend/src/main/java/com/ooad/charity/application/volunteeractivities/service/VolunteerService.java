package com.ooad.charity.application.volunteeractivities.service;

import com.ooad.charity.application.volunteeractivities.dto.*;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.domain.user.Volunteer;
import com.ooad.charity.domain.volunteeractivity.VolunteerParticipation;
import com.ooad.charity.domain.volunteeractivity.VolunteerRegistration;
import com.ooad.charity.external.notification.NotificationQueue;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.persistence.VolunteerActivityDB;
import com.ooad.charity.security.AuditLogger;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * VolunteerService — Tầng xử lý nghiệp vụ Mảng 4 (UC 2.7, 2.8, 2.9, 2.15 & kích hoạt UC 2.19).
 */
@Service
@RequiredArgsConstructor
public class VolunteerService {

    private final VolunteerActivityDB volunteerActivityDB;
    private final CampaignDB campaignDB;
    private final UserDB userDB;
    private final AuditLogger auditLogger;
    private final NotificationQueue notificationQueue;

    // ==================== UC 2.7: Đăng ký tham gia chiến dịch ====================

    public List<OpenVolunteerCampaignDTO> loadOpenVolunteerCampaigns(String volunteerId) {
        return volunteerActivityDB.getOpenVolunteerCampaigns().stream()
                .map(c -> OpenVolunteerCampaignDTO.builder()
                        .campaignId(c.getCampaignId())
                        .campaignName(c.getCampaignName())
                        .category(c.getCategory())
                        .location(c.getLocation())
                        .startDate(c.getStartDate())
                        .endDate(c.getEndDate())
                        .maxVolunteers(c.getMaxVolunteers())
                        .approvedVolunteers(c.getApprovedVolunteers())
                        .remainingSlots(Math.max(0, c.getMaxVolunteers() - c.getApprovedVolunteers()))
                        .alreadyRegistered(volunteerActivityDB.hasActiveRegistration(c.getCampaignId(), volunteerId))
                        .build())
                .toList();
    }

    public PrepareRegistrationDTO prepareRegistrationForm(String volunteerId, String campaignId) {
        Campaign campaign = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        Account account = userDB.getAccountById(volunteerId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản tình nguyện viên."));
        Optional<Volunteer> profile = volunteerActivityDB.getVolunteerProfile(volunteerId);

        return PrepareRegistrationDTO.builder()
                .campaignId(campaign.getCampaignId())
                .campaignName(campaign.getCampaignName())
                .location(campaign.getLocation())
                .maxVolunteers(campaign.getMaxVolunteers())
                .approvedVolunteers(campaign.getApprovedVolunteers())
                .remainingSlots(Math.max(0, campaign.getMaxVolunteers() - campaign.getApprovedVolunteers()))
                .volunteerId(volunteerId)
                .fullName(account.getFullName())
                .email(account.getEmail())
                .phoneNumber(account.getPhoneNumber())
                .skills(profile.map(Volunteer::getSkills).orElse(""))
                .availability(profile.map(Volunteer::getAvailability).orElse(""))
                .alreadyRegistered(volunteerActivityDB.hasActiveRegistration(campaignId, volunteerId))
                .build();
    }

    @Transactional
    public VolunteerRegistrationDetailDTO submitRegistration(String volunteerId, SubmitRegistrationRequest req) {
        Campaign campaign = campaignDB.getCampaignById(req.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        if (!"OPEN".equalsIgnoreCase(campaign.getStatus()) || !campaign.isAcceptingVolunteers()) {
            throw new BusinessException("Chiến dịch hiện không tiếp nhận đăng ký tình nguyện viên.");
        }
        if (campaign.getApprovedVolunteers() >= campaign.getMaxVolunteers()) {
            throw new BusinessException("Chiến dịch đã đủ chỉ tiêu tình nguyện viên.");
        }
        if (volunteerActivityDB.hasActiveRegistration(campaign.getCampaignId(), volunteerId)) {
            throw new BusinessException(HttpStatus.CONFLICT, "Bạn đã đăng ký tham gia chiến dịch này trước đó.");
        }

        // Cập nhật (hoặc khởi tạo) hồ sơ Volunteer (bảng volunteer)
        Volunteer profile = volunteerActivityDB.getVolunteerProfile(volunteerId)
                .orElseGet(() -> Volunteer.builder().volunteerId(volunteerId).build());
        profile.setSkills(req.getSkills().trim());
        profile.setAvailability(req.getAvailability().trim());
        volunteerActivityDB.upsertVolunteerProfile(profile);

        VolunteerRegistration registration = VolunteerRegistration.builder()
                .registrationId("VREG-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .campaignId(campaign.getCampaignId())
                .volunteerId(volunteerId)
                .note(req.getNote() != null ? req.getNote().trim() : null)
                .registeredAt(LocalDateTime.now())
                .reviewStatus("PENDING")
                .build();

        VolunteerRegistration saved = volunteerActivityDB.saveRegistration(registration);
        auditLogger.log(volunteerId, "SUBMIT_VOLUNTEER_REGISTRATION", saved.getRegistrationId(),
                "campaignId=" + campaign.getCampaignId());

        return toRegistrationDetailDTO(saved);
    }

    // ==================== UC 2.8: Xem danh sách chiến dịch đã đăng ký ====================

    public List<VolunteerRegistrationDetailDTO> getRegisteredCampaigns(String volunteerId) {
        return volunteerActivityDB.getRegistrationsByVolunteer(volunteerId).stream()
                .map(this::toRegistrationDetailDTO)
                .toList();
    }

    public VolunteerRegistrationDetailDTO getRegistrationDetail(
            String requesterId,
            boolean isAdmin,
            String registrationId
    ) {
        VolunteerRegistration reg = volunteerActivityDB.getRegistrationById(registrationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đăng ký."));

        if (!isAdmin && !reg.getVolunteerId().equals(requesterId)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem đơn đăng ký của người khác.");
        }
        return toRegistrationDetailDTO(reg);
    }

    // ==================== UC 2.9: Xem lịch sử tham gia ====================

    public List<VolunteerParticipationDetailDTO> getParticipationHistory(String volunteerId) {
        return volunteerActivityDB.getParticipationsByVolunteer(volunteerId).stream()
                .map(this::toParticipationDetailDTO)
                .toList();
    }

    public VolunteerParticipationDetailDTO getParticipationDetail(
            String requesterId,
            boolean isAdmin,
            String participationId
    ) {
        VolunteerParticipation part = volunteerActivityDB.getParticipationById(participationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy bản ghi tham gia."));

        if (!isAdmin && !part.getVolunteerId().equals(requesterId)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem lịch sử tham gia của người khác.");
        }
        return toParticipationDetailDTO(part);
    }

    @Transactional
    public VolunteerParticipationDetailDTO markParticipationCompleted(String adminId, String participationId) {
        VolunteerParticipation part = volunteerActivityDB.getParticipationById(participationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy bản ghi tham gia."));
        if ("COMPLETED".equalsIgnoreCase(part.getParticipationStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Bản ghi tham gia đã được đánh dấu hoàn thành trước đó.");
        }
        part.setParticipationStatus("COMPLETED");
        VolunteerParticipation saved = volunteerActivityDB.saveParticipation(part);
        auditLogger.log(adminId, "COMPLETE_VOLUNTEER_PARTICIPATION", participationId, "status=COMPLETED");
        return toParticipationDetailDTO(saved);
    }

    // ==================== UC 2.15: Duyệt đăng ký tham gia chiến dịch ====================

    public List<VolunteerRegistrationDetailDTO> listRegistrationsForAdmin(String status) {
        List<VolunteerRegistration> list;
        if (status == null || status.isBlank()) {
            list = volunteerActivityDB.getPendingRegistrations();
        } else if ("ALL".equalsIgnoreCase(status)) {
            list = volunteerActivityDB.getAllRegistrations();
        } else {
            list = volunteerActivityDB.getRegistrationsByStatus(status);
        }
        return list.stream().map(this::toRegistrationDetailDTO).toList();
    }

    @Transactional
    public VolunteerRegistrationDetailDTO approveVolunteerRegistration(String adminId, String registrationId) {
        VolunteerRegistration reg = volunteerActivityDB.getRegistrationById(registrationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đăng ký."));

        if (!"PENDING".equalsIgnoreCase(reg.getReviewStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Đơn đăng ký đã được xét duyệt trước đó.");
        }

        Campaign campaign = campaignDB.getCampaignById(reg.getCampaignId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        if (!"OPEN".equalsIgnoreCase(campaign.getStatus())) {
            throw new BusinessException("Không thể duyệt đăng ký tình nguyện cho chiến dịch đã đóng hoặc hoàn thành.");
        }
        if (campaign.getApprovedVolunteers() >= campaign.getMaxVolunteers()) {
            throw new BusinessException("Chiến dịch đã đạt giới hạn chỉ tiêu tình nguyện viên.");
        }

        LocalDateTime now = LocalDateTime.now();

        // Cập nhật chỉ tiêu trên Campaign (được bảo vệ bởi @Version)
        campaign.setApprovedVolunteers(campaign.getApprovedVolunteers() + 1);
        campaignDB.save(campaign);

        // Cập nhật trạng thái đơn đăng ký (được bảo vệ bởi @Version)
        reg.setReviewStatus("APPROVED");
        reg.setReviewedAt(now);
        reg.setReviewedBy(adminId);
        reg.setRejectionReason(null);
        VolunteerRegistration saved = volunteerActivityDB.saveRegistration(reg);

        // Tự động tạo bản ghi VolunteerParticipation cho UC 2.9
        volunteerActivityDB.saveParticipation(VolunteerParticipation.builder()
                .participationId("VPART-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .registrationId(saved.getRegistrationId())
                .campaignId(saved.getCampaignId())
                .volunteerId(saved.getVolunteerId())
                .approvedAt(now)
                .participationStatus("ASSIGNED")
                .build());

        auditLogger.log(adminId, "APPROVE_VOLUNTEER_REGISTRATION", saved.getRegistrationId(),
                "campaignId=" + campaign.getCampaignId());

        // Đẩy thông báo bất đồng bộ sang NotificationWorkerProcess (UC 2.19)
        enqueueVolunteerReviewNotification(saved.getVolunteerId(), campaign.getCampaignName(), true, null);

        return toRegistrationDetailDTO(saved);
    }

    @Transactional
    public VolunteerRegistrationDetailDTO rejectVolunteerRegistration(
            String adminId,
            String registrationId,
            String rejectionReason
    ) {
        if (rejectionReason == null || rejectionReason.isBlank()) {
            throw new BusinessException("Vui lòng nhập lý do từ chối đăng ký.");
        }

        VolunteerRegistration reg = volunteerActivityDB.getRegistrationById(registrationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đăng ký."));

        if (!"PENDING".equalsIgnoreCase(reg.getReviewStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "Đơn đăng ký đã được xét duyệt trước đó.");
        }

        String campaignName = campaignDB.getCampaignById(reg.getCampaignId())
                .map(Campaign::getCampaignName)
                .orElse(reg.getCampaignId());

        reg.setReviewStatus("REJECTED");
        reg.setReviewedAt(LocalDateTime.now());
        reg.setReviewedBy(adminId);
        reg.setRejectionReason(rejectionReason.trim());
        VolunteerRegistration saved = volunteerActivityDB.saveRegistration(reg);

        auditLogger.log(adminId, "REJECT_VOLUNTEER_REGISTRATION", saved.getRegistrationId(),
                "reason=" + saved.getRejectionReason());

        // Đẩy thông báo bất đồng bộ sang NotificationWorkerProcess (UC 2.19)
        enqueueVolunteerReviewNotification(saved.getVolunteerId(), campaignName, false, saved.getRejectionReason());

        return toRegistrationDetailDTO(saved);
    }

    // ==================== Private DTO Mappers ====================

    private VolunteerRegistrationDetailDTO toRegistrationDetailDTO(VolunteerRegistration reg) {
        Optional<Campaign> camp = campaignDB.getCampaignById(reg.getCampaignId());
        Optional<Account> acc = userDB.getAccountById(reg.getVolunteerId());
        Optional<Volunteer> vol = volunteerActivityDB.getVolunteerProfile(reg.getVolunteerId());
        String reviewerName = reg.getReviewedBy() == null ? null
                : userDB.getAccountById(reg.getReviewedBy()).map(Account::getFullName).orElse(reg.getReviewedBy());

        return VolunteerRegistrationDetailDTO.builder()
                .registrationId(reg.getRegistrationId())
                .campaignId(reg.getCampaignId())
                .campaignName(camp.map(Campaign::getCampaignName).orElse(reg.getCampaignId()))
                .campaignLocation(camp.map(Campaign::getLocation).orElse(""))
                .campaignStartDate(camp.map(Campaign::getStartDate).orElse(null))
                .campaignEndDate(camp.map(Campaign::getEndDate).orElse(null))
                .volunteerId(reg.getVolunteerId())
                .volunteerName(acc.map(Account::getFullName).orElse(reg.getVolunteerId()))
                .volunteerEmail(acc.map(Account::getEmail).orElse(""))
                .volunteerPhone(acc.map(Account::getPhoneNumber).orElse(""))
                .skills(vol.map(Volunteer::getSkills).orElse(""))
                .availability(vol.map(Volunteer::getAvailability).orElse(""))
                .note(reg.getNote())
                .registeredAt(reg.getRegisteredAt())
                .reviewStatus(reg.getReviewStatus())
                .reviewedAt(reg.getReviewedAt())
                .reviewedBy(reviewerName)
                .rejectionReason(reg.getRejectionReason())
                .version(reg.getVersion())
                .build();
    }

    private VolunteerParticipationDetailDTO toParticipationDetailDTO(VolunteerParticipation part) {
        Optional<Campaign> camp = campaignDB.getCampaignById(part.getCampaignId());
        Optional<VolunteerRegistration> reg = volunteerActivityDB.getRegistrationById(part.getRegistrationId());

        return VolunteerParticipationDetailDTO.builder()
                .participationId(part.getParticipationId())
                .registrationId(part.getRegistrationId())
                .campaignId(part.getCampaignId())
                .campaignName(camp.map(Campaign::getCampaignName).orElse(part.getCampaignId()))
                .campaignLocation(camp.map(Campaign::getLocation).orElse(""))
                .campaignStartDate(camp.map(Campaign::getStartDate).orElse(null))
                .campaignEndDate(camp.map(Campaign::getEndDate).orElse(null))
                .approvedAt(part.getApprovedAt())
                .participationStatus(part.getParticipationStatus())
                .note(reg.map(VolunteerRegistration::getNote).orElse(null))
                .build();
    }

    private void enqueueVolunteerReviewNotification(
            String recipientAccountId,
            String campaignName,
            boolean approved,
            String rejectionReason
    ) {
        String title = approved
                ? "Đơn đăng ký tình nguyện viên đã được chấp thuận"
                : "Đơn đăng ký tình nguyện viên chưa được chấp thuận";
        String content = approved
                ? String.format(
                        "Chúc mừng! Đơn đăng ký tham gia chiến dịch \"%s\" của bạn đã được Quản trị viên chấp thuận. Vui lòng kiểm tra mục Lịch sử tham gia để theo dõi lịch hoạt động.",
                        campaignName
                )
                : String.format(
                        "Đơn đăng ký tham gia chiến dịch \"%s\" của bạn chưa được chấp thuận. Lý do: %s.",
                        campaignName,
                        (rejectionReason == null || rejectionReason.isBlank()) ? "Không phù hợp yêu cầu" : rejectionReason
                );
        notificationQueue.enqueueReviewResult(recipientAccountId, title, content);
    }
}
