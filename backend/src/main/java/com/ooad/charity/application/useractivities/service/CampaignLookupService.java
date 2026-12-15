package com.ooad.charity.application.useractivities.service;

import com.ooad.charity.application.useractivities.dto.CampaignDetailDTO;
import com.ooad.charity.application.useractivities.dto.CampaignOverviewStatsDTO;
import com.ooad.charity.application.useractivities.dto.CampaignSummaryDTO;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * CampaignLookupService — Xử lý nghiệp vụ tra cứu, tìm kiếm và xem chi tiết chiến dịch (UC 2.4).
 * Sở hữu: Mảng 2.
 */
@Service
@RequiredArgsConstructor
public class CampaignLookupService {

    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;
    private final UserDB userDB;

    @Transactional(readOnly = true)
    public List<CampaignSummaryDTO> searchCampaigns(String keyword, String category, String status) {
        return campaignDB.searchCampaigns(keyword, category, status).stream()
                .map(this::toSummaryDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getCategories() {
        return campaignDB.getDistinctCategories();
    }

    @Transactional(readOnly = true)
    public CampaignOverviewStatsDTO getOverviewStats() {
        List<Campaign> allCampaigns = campaignDB.getAllCampaigns();
        List<Expense> allExpenses = financeDB.getAllExpenses();

        BigDecimal totalCollected = allCampaigns.stream()
                .map(c -> c.getCollectedAmount() != null ? c.getCollectedAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalDisbursed = allExpenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long totalApprovedVolunteers = allCampaigns.stream()
                .mapToLong(Campaign::getApprovedVolunteers)
                .sum();

        long openCount = allCampaigns.stream().filter(c -> "OPEN".equalsIgnoreCase(c.getStatus())).count();
        long completedCount = allCampaigns.stream().filter(c -> "COMPLETED".equalsIgnoreCase(c.getStatus())).count();
        long closedCount = allCampaigns.stream().filter(c -> "CLOSED".equalsIgnoreCase(c.getStatus())).count();

        return CampaignOverviewStatsDTO.builder()
                .totalCollected(totalCollected)
                .totalDisbursed(totalDisbursed)
                .totalConfirmedDonations(campaignDB.countConfirmedDonations())
                .totalApprovedVolunteers(totalApprovedVolunteers)
                .totalCampaigns(allCampaigns.size())
                .openCampaigns(openCount)
                .completedCampaigns(completedCount)
                .closedCampaigns(closedCount)
                .categories(campaignDB.getDistinctCategories())
                .build();
    }

    @Transactional(readOnly = true)
    public CampaignDetailDTO getCampaignDetail(String campaignId) {
        Campaign c = campaignDB.getCampaignById(campaignId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));

        List<Donation> confirmedDonations = campaignDB.getConfirmedDonationsByCampaign(campaignId);
        List<Expense> expenses = financeDB.getExpensesByCampaign(campaignId);

        BigDecimal totalSpent = expenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<CampaignDetailDTO.PublicDonationItemDTO> donationDTOs = confirmedDonations.stream()
                .map(d -> {
                    String donorName = userDB.getAccountById(d.getDonorAccountId())
                            .map(Account::getFullName)
                            .orElse("Nhà hảo tâm");
                    return CampaignDetailDTO.PublicDonationItemDTO.builder()
                            .donationId(d.getDonationId())
                            .donorName(donorName)
                            .amount(d.getAmount())
                            .message(d.getMessage())
                            .donatedAt(d.getDonatedAt())
                            .build();
                })
                .toList();

        List<CampaignDetailDTO.PublicExpenseItemDTO> expenseDTOs = expenses.stream()
                .map(e -> {
                    String recorderName = userDB.getAccountById(e.getRecordedBy())
                            .map(Account::getFullName)
                            .orElse(e.getRecordedBy());
                    return CampaignDetailDTO.PublicExpenseItemDTO.builder()
                            .expenseId(e.getExpenseId())
                            .amount(e.getAmount())
                            .purpose(e.getPurpose())
                            .recordedAt(e.getRecordedAt())
                            .recordedBy(recorderName)
                            .build();
                })
                .toList();

        return CampaignDetailDTO.builder()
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

    public CampaignSummaryDTO toSummaryDTO(Campaign c) {
        BigDecimal totalSpent = financeDB.sumExpensesByCampaign(c.getCampaignId());
        long confirmedDonations = campaignDB.countConfirmedDonationsByCampaign(c.getCampaignId());
        return CampaignSummaryDTO.builder()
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

    public static int calcProgressPercent(BigDecimal collected, BigDecimal target) {
        if (collected == null || target == null || target.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        int pct = collected.multiply(BigDecimal.valueOf(100))
                .divide(target, 0, RoundingMode.HALF_UP)
                .intValue();
        return Math.max(0, Math.min(100, pct));
    }
}
