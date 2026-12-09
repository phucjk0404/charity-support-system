package com.ooad.charity.domain.volunteeractivity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "volunteer_registration")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VolunteerRegistration {

    @Id
    @Column(name = "registration_id", length = 32)
    private String registrationId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "volunteer_id", length = 32, nullable = false)
    private String volunteerId;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "registered_at", nullable = false)
    private LocalDateTime registeredAt;

    @Column(name = "review_status", length = 32, nullable = false)
    private String reviewStatus; // PENDING, APPROVED, REJECTED

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "reviewed_by", length = 32)
    private String reviewedBy;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Version
    @Column(name = "version", nullable = false)
    private Integer version;
}
