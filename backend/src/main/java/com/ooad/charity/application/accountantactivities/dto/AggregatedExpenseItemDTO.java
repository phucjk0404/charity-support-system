package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Khoản chi đã hạch toán tham gia tổng hợp thu–chi (UC 2.20 & UC 2.17). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AggregatedExpenseItemDTO {
    private String expenseId;
    private String campaignId;
    private String campaignName;
    private BigDecimal amount;
    private String purpose;
    private LocalDateTime recordedAt;
    private String recordedBy;
    private String recordedByName;
}
