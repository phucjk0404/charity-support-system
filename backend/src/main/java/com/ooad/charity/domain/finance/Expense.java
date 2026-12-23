package com.ooad.charity.domain.finance;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "expense")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Expense {

    @Id
    @Column(name = "expense_id", length = 32)
    private String expenseId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "recorded_by", length = 32, nullable = false)
    private String recordedBy;

    @Column(name = "receipt_id", length = 32, unique = true)
    private String receiptId;

    @Column(name = "amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(name = "purpose", length = 500, nullable = false)
    private String purpose;

    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt;
}
