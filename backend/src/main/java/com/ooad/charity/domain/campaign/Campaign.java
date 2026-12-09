package com.ooad.charity.domain.campaign;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "campaign")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Campaign {

    @Id
    @Column(name = "campaign_id", length = 32)
    private String campaignId;

    @Column(name = "campaign_name", length = 255, nullable = false)
    private String campaignName;

    @Column(name = "category", length = 100, nullable = false)
    private String category;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "location", length = 255)
    private String location;

    @Column(name = "target_beneficiary_group", length = 255)
    private String targetBeneficiaryGroup;

    @Column(name = "target_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal targetAmount;

    @Column(name = "collected_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal collectedAmount;

    @Column(name = "start_date", nullable = false)
    private LocalDateTime startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDateTime endDate;

    @Column(name = "status", length = 32, nullable = false)
    private String status; // OPEN, CLOSED, COMPLETED

    @Column(name = "accepting_donations", nullable = false)
    private boolean acceptingDonations;

    @Column(name = "max_volunteers", nullable = false)
    private int maxVolunteers;

    @Column(name = "approved_volunteers", nullable = false)
    private int approvedVolunteers;

    @Column(name = "accepting_volunteers", nullable = false)
    private boolean acceptingVolunteers;

    @Column(name = "accepting_support_requests", nullable = false)
    private boolean acceptingSupportRequests;

    @Version
    @Column(name = "version", nullable = false)
    private Integer version;
}
