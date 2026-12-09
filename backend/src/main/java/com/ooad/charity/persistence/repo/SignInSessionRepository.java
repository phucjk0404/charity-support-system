package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.user.SignInSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SignInSessionRepository extends JpaRepository<SignInSession, String> {
    Optional<SignInSession> findByJwtTokenAndActiveTrue(String jwtToken);
}
