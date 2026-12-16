package com.ooad.charity.application.useractivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * CampaignSummaryDTO — DTO trả về cho danh sách / tìm kiếm chiến dịch (UC 2.4 & UC 2.16).
 * Giữ nguyên toàn bộ trường chuẩn của Entity Campaign + chỉ số tiến độ minh bạch.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CampaignSummaryDTO {
    private String campaignId;
    private String campaignName;
    private String category;
    private String description;
    private String location;
    private String targetBeneficiaryGroup;
    private BigDecimal targetAmount;
    private BigDecimal collectedAmount;
    private LocalDateTime startDate;
    private LocalDateTime endDate;
    private String status;
    private boolean acceptingDonations;
    private int maxVolunteers;
    private int approvedVolunteers;
    private boolean acceptingVolunteers;
    private boolean acceptingSupportRequests;
    private Integer version;

    // Chỉ số mở rộng phục vụ hiển thị tiến độ & minh bạch
    private int progressPercent;
    private int remainingVolunteerSlots;
    private BigDecimal totalSpent;
    private long confirmedDonationCount;
}
