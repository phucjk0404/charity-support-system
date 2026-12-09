package com.ooad.charity.application.volunteeractivities.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class OpenVolunteerCampaignDTO {
    private String campaignId;
    private String campaignName;
    private String category;
    private String location;
    private LocalDateTime startDate;
    private LocalDateTime endDate;
    private int maxVolunteers;
    private int approvedVolunteers;
    private int remainingSlots;
    private boolean alreadyRegistered;
}