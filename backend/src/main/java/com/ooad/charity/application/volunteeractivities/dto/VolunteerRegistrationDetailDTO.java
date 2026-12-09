package com.ooad.charity.application.volunteeractivities.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class VolunteerRegistrationDetailDTO {
    private String registrationId;
    private String campaignId;
    private String campaignName;
    private String campaignLocation;
    private LocalDateTime campaignStartDate;
    private LocalDateTime campaignEndDate;
    private String volunteerId;
    private String volunteerName;
    private String volunteerEmail;
    private String volunteerPhone;
    private String skills;
    private String availability;
    private String note;
    private LocalDateTime registeredAt;
    private String reviewStatus;
    private LocalDateTime reviewedAt;
    private String reviewedBy;
    private String rejectionReason;
    private Integer version;
}