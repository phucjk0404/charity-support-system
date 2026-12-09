package com.ooad.charity.domain.volunteeractivity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "volunteer_participation")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VolunteerParticipation {

    @Id
    @Column(name = "participation_id", length = 32)
    private String participationId;

    @Column(name = "registration_id", length = 32, nullable = false)
    private String registrationId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "volunteer_id", length = 32, nullable = false)
    private String volunteerId;

    @Column(name = "approved_at", nullable = false)
    private LocalDateTime approvedAt;

    @Column(name = "participation_status", length = 32, nullable = false)
    private String participationStatus; // ASSIGNED, COMPLETED
}
