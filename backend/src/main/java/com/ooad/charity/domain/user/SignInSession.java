package com.ooad.charity.domain.user;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "sign_in_session")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SignInSession {

    @Id
    @Column(name = "session_id", length = 64)
    private String sessionId;

    @Column(name = "account_id", length = 32, nullable = false)
    private String accountId;

    @Column(name = "jwt_token", length = 512)
    private String jwtToken;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "last_accessed_at", nullable = false)
    private LocalDateTime lastAccessedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "active", nullable = false)
    private boolean active;
}
