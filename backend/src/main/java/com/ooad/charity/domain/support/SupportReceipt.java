package com.ooad.charity.domain.support;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "support_receipt")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupportReceipt {

    @Id
    @Column(name = "receipt_id", length = 32)
    private String receiptId;

    @Column(name = "request_id", length = 32, nullable = false, unique = true)
    private String requestId;

    @Column(name = "beneficiary_id", length = 32, nullable = false)
    private String beneficiaryId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "support_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal supportAmount;

    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt;

    @Column(name = "support_note", length = 500)
    private String supportNote;
}
