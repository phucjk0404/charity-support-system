package com.ooad.charity.domain.user;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "volunteer")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Volunteer {

    @Id
    @Column(name = "volunteer_id", length = 32)
    private String volunteerId;

    @Column(name = "skills", columnDefinition = "TEXT")
    private String skills;

    @Column(name = "availability", length = 255)
    private String availability;
}
