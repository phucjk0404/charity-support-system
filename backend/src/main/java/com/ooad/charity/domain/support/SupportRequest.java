package com.ooad.charity.domain.support;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "support_request")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupportRequest {

    @Id
    @Column(name = "request_id", length = 32)
    private String requestId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "beneficiary_id", length = 32, nullable = false)
    private String beneficiaryId;

    @Column(name = "circumstance_detail", columnDefinition = "TEXT", nullable = false)
    private String circumstanceDetail;

    @Column(name = "evidence_document_url", length = 500)
    private String evidenceDocumentUrl;

    @Column(name = "requested_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal requestedAmount;

    @Column(name = "review_status", length = 32, nullable = false)
    private String reviewStatus; // PENDING, APPROVED, REJECTED

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "reviewed_by", length = 32)
    private String reviewedBy;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Integer version;
}
