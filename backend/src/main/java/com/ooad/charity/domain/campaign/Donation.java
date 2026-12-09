package com.ooad.charity.domain.campaign;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "donation")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Donation {

    @Id
    @Column(name = "donation_id", length = 32)
    private String donationId;

    @Column(name = "campaign_id", length = 32, nullable = false)
    private String campaignId;

    @Column(name = "donor_account_id", length = 32, nullable = false)
    private String donorAccountId;

    @Column(name = "transaction_id", length = 64, nullable = false, unique = true)
    private String transactionId;

    @Column(name = "amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(name = "message", length = 500)
    private String message;

    @Column(name = "donated_at", nullable = false)
    private LocalDateTime donatedAt;

    @Column(name = "confirmed", nullable = false)
    private boolean confirmed;
}
