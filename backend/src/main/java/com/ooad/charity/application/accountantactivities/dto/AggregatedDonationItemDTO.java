package com.ooad.charity.application.accountantactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Khoản quyên góp đã xác nhận tham gia tổng hợp thu–chi (UC 2.20 & UC 2.17). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AggregatedDonationItemDTO {
    private String donationId;
    private String campaignId;
    private String campaignName;
    private String donorAccountId;
    private String donorName;
    private String transactionId;
    private BigDecimal amount;
    private String message;
    private LocalDateTime donatedAt;
}
