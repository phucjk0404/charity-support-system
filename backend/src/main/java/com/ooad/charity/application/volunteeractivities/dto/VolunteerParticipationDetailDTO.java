package com.ooad.charity.application.volunteeractivities.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class VolunteerParticipationDetailDTO {
    private String participationId;
    private String registrationId;
    private String campaignId;
    private String campaignName;
    private String campaignLocation;
    private LocalDateTime campaignStartDate;
    private LocalDateTime campaignEndDate;
    private LocalDateTime approvedAt;
    private String participationStatus;
    private String note;
}