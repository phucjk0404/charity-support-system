package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Chi tiết báo cáo tài chính đã lưu kèm danh sách Donation & Expense đã khóa liên kết N-N (UC 2.17). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FinancialReportDetailDTO {
    private String reportId;
    private String campaignScope;
    private LocalDateTime fromDate;
    private LocalDateTime toDate;
    private BigDecimal totalIncome;
    private BigDecimal totalExpense;
    private BigDecimal balanceDifference;
    private LocalDateTime createdAt;
    private String createdBy;
    private String createdByName;
    private int donationCount;
    private int expenseCount;
    private List<AggregatedDonationItemDTO> donations;
    private List<AggregatedExpenseItemDTO> expenses;
}
