package com.ooad.charity.application.adminactivities.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * AdminCampaignDetailDTO — DTO chi tiết chiến dịch cho gói Application::AdminActivities (UC 2.16).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminCampaignDetailDTO {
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
    private int progressPercent;
    private int remainingVolunteerSlots;
    private BigDecimal totalSpent;
    private long confirmedDonationCount;
    private List<PublicDonationItemDTO> donations;
    private List<PublicExpenseItemDTO> expenses;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PublicDonationItemDTO {
        private String donationId;
        private String donorName;
        private BigDecimal amount;
        private String message;
        private LocalDateTime donatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PublicExpenseItemDTO {
        private String expenseId;
        private BigDecimal amount;
        private String purpose;
        private LocalDateTime recordedAt;
        private String recordedBy;
    }
}
