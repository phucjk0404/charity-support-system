package com.ooad.charity.domain.user;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "beneficiary")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Beneficiary {

    @Id
    @Column(name = "beneficiary_id", length = 32)
    private String beneficiaryId;

    @Column(name = "address", columnDefinition = "TEXT")
    private String address;

    @Column(name = "circumstance_summary", columnDefinition = "TEXT")
    private String circumstanceSummary;
}
