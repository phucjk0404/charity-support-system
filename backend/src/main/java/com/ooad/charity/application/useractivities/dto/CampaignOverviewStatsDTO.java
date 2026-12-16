package com.ooad.charity.application.useractivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

/**
 * CampaignOverviewStatsDTO — Số liệu tổng hợp minh bạch trên trang tra cứu chiến dịch (UC 2.4).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CampaignOverviewStatsDTO {
    private BigDecimal totalCollected;
    private BigDecimal totalDisbursed;
    private long totalConfirmedDonations;
    private long totalApprovedVolunteers;
    private long totalCampaigns;
    private long openCampaigns;
    private long completedCampaigns;
    private long closedCampaigns;
    private List<String> categories;
}
