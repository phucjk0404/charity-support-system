package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/** Số liệu tổng hợp thu–chi chi tiết theo từng chiến dịch phục vụ biểu đồ & đối soát (UC 2.20). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CampaignFinanceBreakdownDTO {
    private String campaignId;
    private String campaignName;
    private BigDecimal totalIncome;
    private BigDecimal totalExpense;
    private BigDecimal balanceDifference;
    private int donationCount;
    private int expenseCount;
}
