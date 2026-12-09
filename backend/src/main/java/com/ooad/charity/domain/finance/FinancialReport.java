package com.ooad.charity.domain.finance;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "financial_report")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FinancialReport {

    @Id
    @Column(name = "report_id", length = 32)
    private String reportId;

    @Column(name = "campaign_scope", length = 255, nullable = false)
    private String campaignScope;

    @Column(name = "from_date", nullable = false)
    private LocalDateTime fromDate;

    @Column(name = "to_date", nullable = false)
    private LocalDateTime toDate;

    @Column(name = "total_income", precision = 15, scale = 2, nullable = false)
    private BigDecimal totalIncome;

    @Column(name = "total_expense", precision = 15, scale = 2, nullable = false)
    private BigDecimal totalExpense;

    @Column(name = "balance_difference", precision = 15, scale = 2, nullable = false)
    private BigDecimal balanceDifference;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by", length = 32, nullable = false)
    private String createdBy;
}
