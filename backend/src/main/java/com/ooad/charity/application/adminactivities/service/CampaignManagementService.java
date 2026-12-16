package com.ooad.charity.application.adminactivities.service;

import com.ooad.charity.application.adminactivities.dto.AdminCampaignDetailDTO;
import com.ooad.charity.application.adminactivities.dto.AdminCampaignSummaryDTO;
import com.ooad.charity.application.adminactivities.dto.CloseCampaignRequest;
import com.ooad.charity.application.adminactivities.dto.CreateCampaignRequest;
import com.ooad.charity.application.adminactivities.dto.UpdateCampaignRequest;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.security.AuditLogger;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.List;
import java.util.UUID;

/**
 * CampaignManagementService — Xử lý nghiệp vụ quản lý chiến dịch cho Quản trị viên (UC 2.16).
 * Áp dụng đầy đủ quy tắc dữ liệu, ràng buộc hạn mức, khóa lạc quan (@Version) và không xóa chiến dịch.
 * Sở hữu: Mảng 2.
 */
@Service
@RequiredArgsConstructor
public class CampaignManagementService {

    private static final String STATUS_OPEN = "OPEN";
    private static final String STATUS_CLOSED = "CLOSED";
    private static final String STATUS_COMPLETED = "COMPLETED";

    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;
    private final UserDB userDB;
    private final AuditLogger auditLogger;

    @Transactional(readOnly = true)
    public List<AdminCampaignSummaryDTO> listCampaigns(String keyword, String category, String status) {
        return campaignDB.searchCampaigns(keyword, category, status).stream()
                .map(this::toSummaryDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminCampaignDetailDTO getCampaignDetail(String campaignId) {
        Campaign c = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        List<Donation> confirmedDonations = campaignDB.getConfirmedDonationsByCampaign(campaignId);
        List<Expense> expenses = financeDB.getExpensesByCampaign(campaignId);
        BigDecimal totalSpent = expenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<AdminCampaignDetailDTO.PublicDonationItemDTO> donationDTOs = confirmedDonations.stream()
                .map(d -> AdminCampaignDetailDTO.PublicDonationItemDTO.builder()
                        .donationId(d.getDonationId())
                        .donorName(userDB.getAccountById(d.getDonorAccountId())
                                .map(Account::getFullName)
                                .orElse("Nhà hảo tâm"))
                        .amount(d.getAmount())
                        .message(d.getMessage())
                        .donatedAt(d.getDonatedAt())
                        .build())
                .toList();

        List<AdminCampaignDetailDTO.PublicExpenseItemDTO> expenseDTOs = expenses.stream()
                .map(e -> AdminCampaignDetailDTO.PublicExpenseItemDTO.builder()
                        .expenseId(e.getExpenseId())
                        .amount(e.getAmount())
                        .purpose(e.getPurpose())
                        .recordedAt(e.getRecordedAt())
                        .recordedBy(userDB.getAccountById(e.getRecordedBy())
                                .map(Account::getFullName)
                                .orElse(e.getRecordedBy()))
                        .build())
                .toList();

        return AdminCampaignDetailDTO.builder()
                .campaignId(c.getCampaignId())
                .campaignName(c.getCampaignName())
                .category(c.getCategory())
                .description(c.getDescription())
                .location(c.getLocation())
                .targetBeneficiaryGroup(c.getTargetBeneficiaryGroup())
                .targetAmount(c.getTargetAmount())
                .collectedAmount(c.getCollectedAmount())
                .startDate(c.getStartDate())
                .endDate(c.getEndDate())
                .status(c.getStatus())
                .acceptingDonations(c.isAcceptingDonations())
                .maxVolunteers(c.getMaxVolunteers())
                .approvedVolunteers(c.getApprovedVolunteers())
                .acceptingVolunteers(c.isAcceptingVolunteers())
                .acceptingSupportRequests(c.isAcceptingSupportRequests())
                .version(c.getVersion())
                .progressPercent(calcProgressPercent(c.getCollectedAmount(), c.getTargetAmount()))
                .remainingVolunteerSlots(Math.max(0, c.getMaxVolunteers() - c.getApprovedVolunteers()))
                .totalSpent(totalSpent)
                .confirmedDonationCount(confirmedDonations.size())
                .donations(donationDTOs)
                .expenses(expenseDTOs)
                .build();
    }

    private AdminCampaignSummaryDTO toSummaryDTO(Campaign c) {
        BigDecimal totalSpent = financeDB.sumExpensesByCampaign(c.getCampaignId());
        long confirmedDonations = campaignDB.countConfirmedDonationsByCampaign(c.getCampaignId());
        return AdminCampaignSummaryDTO.builder()
                .campaignId(c.getCampaignId())
                .campaignName(c.getCampaignName())
                .category(c.getCategory())
                .description(c.getDescription())
                .location(c.getLocation())
                .targetBeneficiaryGroup(c.getTargetBeneficiaryGroup())
                .targetAmount(c.getTargetAmount())
                .collectedAmount(c.getCollectedAmount())
                .startDate(c.getStartDate())
                .endDate(c.getEndDate())
                .status(c.getStatus())
                .acceptingDonations(c.isAcceptingDonations())
                .maxVolunteers(c.getMaxVolunteers())
                .approvedVolunteers(c.getApprovedVolunteers())
                .acceptingVolunteers(c.isAcceptingVolunteers())
                .acceptingSupportRequests(c.isAcceptingSupportRequests())
                .version(c.getVersion())
                .progressPercent(calcProgressPercent(c.getCollectedAmount(), c.getTargetAmount()))
                .remainingVolunteerSlots(Math.max(0, c.getMaxVolunteers() - c.getApprovedVolunteers()))
                .totalSpent(totalSpent)
                .confirmedDonationCount(confirmedDonations)
                .build();
    }

    private static int calcProgressPercent(BigDecimal collected, BigDecimal target) {
        if (collected == null || target == null || target.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        int pct = collected.multiply(BigDecimal.valueOf(100))
                .divide(target, 0, RoundingMode.HALF_UP)
                .intValue();
        return Math.max(0, Math.min(100, pct));
    }

    @Transactional
    public Campaign createCampaign(String adminId, CreateCampaignRequest req) {
        validateDateRange(req.getStartDate(), req.getEndDate());

        boolean acceptDonations = req.getAcceptingDonations() == null || req.getAcceptingDonations();
        boolean acceptVolunteers = req.getAcceptingVolunteers() == null || req.getAcceptingVolunteers();
        boolean acceptSupport = req.getAcceptingSupportRequests() == null || req.getAcceptingSupportRequests();

        int maxVolunteers = req.getMaxVolunteers() != null ? req.getMaxVolunteers() : 0;
        validateVolunteerQuota(maxVolunteers, 0, acceptVolunteers);
        validateTargetAmount(req.getTargetAmount());

        String campaignId;
        if (req.getCampaignId() != null && !req.getCampaignId().isBlank()) {
            campaignId = req.getCampaignId().trim().toUpperCase();
            if (campaignDB.existsCampaignById(campaignId)) {
                throw new BusinessException(HttpStatus.CONFLICT,
                        "Mã chiến dịch '" + campaignId + "' đã tồn tại trong hệ thống.");
            }
        } else {
            campaignId = "CMP-" + Year.now().getValue() + "-"
                    + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        }

        Campaign campaign = Campaign.builder()
                .campaignId(campaignId)
                .campaignName(req.getCampaignName().trim())
                .category(req.getCategory().trim())
                .description(req.getDescription().trim())
                .location(req.getLocation().trim())
                .targetBeneficiaryGroup(req.getTargetBeneficiaryGroup().trim())
                .targetAmount(req.getTargetAmount())
                .collectedAmount(BigDecimal.ZERO)
                .startDate(req.getStartDate())
                .endDate(req.getEndDate())
                .status(STATUS_OPEN)
                .acceptingDonations(acceptDonations)
                .maxVolunteers(maxVolunteers)
                .approvedVolunteers(0)
                .acceptingVolunteers(acceptVolunteers)
                .acceptingSupportRequests(acceptSupport)
                .build();

        Campaign saved = campaignDB.save(campaign);
        auditLogger.log(adminId, "CREATE_CAMPAIGN", saved.getCampaignId(), saved.getCampaignName());
        return saved;
    }

    @Transactional
    public Campaign updateCampaign(String adminId, String campaignId, UpdateCampaignRequest req) {
        Campaign existing = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        // Quy tắc nghiệp vụ UC 2.16: Chiến dịch đã kết thúc chỉ được xem, không được cập nhật hoặc mở lại
        if (!STATUS_OPEN.equalsIgnoreCase(existing.getStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Chiến dịch đã kết thúc (" + existing.getStatus()
                            + "), chỉ được phép xem và không thể cập nhật hoặc mở lại.");
        }

        // Kiểm tra khóa lạc quan nếu client gửi kèm version
        if (req.getVersion() != null && existing.getVersion() != null
                && !req.getVersion().equals(existing.getVersion())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Dữ liệu chiến dịch vừa được cập nhật bởi phiên khác. Vui lòng tải lại và thử lại.");
        }

        if (req.getCampaignName() != null) {
            existing.setCampaignName(requireNonBlank(req.getCampaignName(), "Tên chiến dịch"));
        }
        if (req.getCategory() != null) {
            existing.setCategory(requireNonBlank(req.getCategory(), "Danh mục chiến dịch"));
        }
        if (req.getDescription() != null) {
            existing.setDescription(requireNonBlank(req.getDescription(), "Mô tả chiến dịch"));
        }
        if (req.getLocation() != null) {
            existing.setLocation(requireNonBlank(req.getLocation(), "Địa điểm triển khai"));
        }
        if (req.getTargetBeneficiaryGroup() != null) {
            existing.setTargetBeneficiaryGroup(
                    requireNonBlank(req.getTargetBeneficiaryGroup(), "Nhóm đối tượng thụ hưởng"));
        }
        if (req.getTargetAmount() != null) {
            validateTargetAmount(req.getTargetAmount());
            existing.setTargetAmount(req.getTargetAmount());
        }

        LocalDateTime effectiveStart = req.getStartDate() != null ? req.getStartDate() : existing.getStartDate();
        LocalDateTime effectiveEnd = req.getEndDate() != null ? req.getEndDate() : existing.getEndDate();
        validateDateRange(effectiveStart, effectiveEnd);
        existing.setStartDate(effectiveStart);
        existing.setEndDate(effectiveEnd);

        boolean effectiveAcceptVolunteers = req.getAcceptingVolunteers() != null
                ? req.getAcceptingVolunteers() : existing.isAcceptingVolunteers();
        int effectiveMaxVolunteers = req.getMaxVolunteers() != null
                ? req.getMaxVolunteers() : existing.getMaxVolunteers();
        validateVolunteerQuota(effectiveMaxVolunteers, existing.getApprovedVolunteers(), effectiveAcceptVolunteers);
        existing.setMaxVolunteers(effectiveMaxVolunteers);
        existing.setAcceptingVolunteers(effectiveAcceptVolunteers);

        if (req.getAcceptingDonations() != null) {
            existing.setAcceptingDonations(req.getAcceptingDonations());
        }
        if (req.getAcceptingSupportRequests() != null) {
            existing.setAcceptingSupportRequests(req.getAcceptingSupportRequests());
        }

        Campaign saved = campaignDB.save(existing);
        auditLogger.log(adminId, "UPDATE_CAMPAIGN", campaignId, saved.getCampaignName());
        return saved;
    }

    @Transactional
    public Campaign closeCampaign(String adminId, String campaignId, CloseCampaignRequest req) {
        Campaign existing = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        if (!STATUS_OPEN.equalsIgnoreCase(existing.getStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Chiến dịch đã kết thúc trước đó (" + existing.getStatus() + ").");
        }

        String targetStatus = STATUS_CLOSED;
        if (req != null && req.getStatus() != null && !req.getStatus().isBlank()) {
            String normalized = req.getStatus().trim().toUpperCase();
            if (!STATUS_CLOSED.equals(normalized) && !STATUS_COMPLETED.equals(normalized)) {
                throw new BusinessException("Trạng thái kết thúc không hợp lệ. Chỉ chấp nhận CLOSED hoặc COMPLETED.");
            }
            targetStatus = normalized;
        }

        existing.setStatus(targetStatus);
        existing.setAcceptingDonations(false);
        existing.setAcceptingVolunteers(false);
        existing.setAcceptingSupportRequests(false);

        Campaign saved = campaignDB.save(existing);
        auditLogger.log(adminId, "CLOSE_CAMPAIGN", campaignId, targetStatus);
        return saved;
    }

    private String requireNonBlank(String value, String fieldLabel) {
        if (value == null || value.isBlank()) {
            throw new BusinessException(fieldLabel + " không được để trống.");
        }
        return value.trim();
    }

    private void validateDateRange(LocalDateTime startDate, LocalDateTime endDate) {
        if (startDate == null || endDate == null) {
            throw new BusinessException("Thời gian bắt đầu và thời gian kết thúc không được để trống.");
        }
        if (endDate.isBefore(startDate)) {
            throw new BusinessException("Thời gian kết thúc không được sớm hơn thời gian bắt đầu.");
        }
    }

    private void validateTargetAmount(BigDecimal targetAmount) {
        if (targetAmount == null || targetAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Mục tiêu tài chính phải lớn hơn 0.");
        }
    }

    private void validateVolunteerQuota(int maxVolunteers, int approvedVolunteers, boolean acceptingVolunteers) {
        if (maxVolunteers < 0) {
            throw new BusinessException("Chỉ tiêu tình nguyện viên không được âm.");
        }
        if (maxVolunteers < approvedVolunteers) {
            throw new BusinessException("Chỉ tiêu tình nguyện viên tối đa (" + maxVolunteers
                    + ") không được nhỏ hơn số tình nguyện viên đã được duyệt (" + approvedVolunteers + ").");
        }
        if (acceptingVolunteers && maxVolunteers < 1) {
            throw new BusinessException("Khi mở tuyển tình nguyện viên, chỉ tiêu tối đa phải từ 1 trở lên.");
        }
    }
}
