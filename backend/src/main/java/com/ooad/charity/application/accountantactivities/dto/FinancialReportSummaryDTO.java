package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Tóm tắt báo cáo tài chính đã lưu kèm số lượng giao dịch liên kết (UC 2.17). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FinancialReportSummaryDTO {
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
}
