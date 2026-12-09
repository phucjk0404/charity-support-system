package com.ooad.charity.application.volunteeractivities.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class PrepareRegistrationDTO {
    private String campaignId;
    private String campaignName;
    private String location;
    private int maxVolunteers;
    private int approvedVolunteers;
    private int remainingSlots;
    private String volunteerId;
    private String fullName;
    private String email;
    private String phoneNumber;
    private String skills;
    private String availability;
    private boolean alreadyRegistered;
}