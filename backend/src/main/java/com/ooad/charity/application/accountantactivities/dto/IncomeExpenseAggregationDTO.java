package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Kết quả tổng hợp dữ liệu thu–chi trong phạm vi chiến dịch & khoảng thời gian (UC 2.20). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IncomeExpenseAggregationDTO {
    private String campaignId;
    private String campaignScope;
    private LocalDateTime fromDate;
    private LocalDateTime toDate;
    private int campaignCount;
    private BigDecimal totalIncome;
    private BigDecimal totalExpense;
    private BigDecimal balanceDifference;
    private int donationCount;
    private int expenseCount;
    private boolean hasData;
    private List<CampaignFinanceBreakdownDTO> campaignBreakdowns;
    private List<AggregatedDonationItemDTO> donations;
    private List<AggregatedExpenseItemDTO> expenses;
}
