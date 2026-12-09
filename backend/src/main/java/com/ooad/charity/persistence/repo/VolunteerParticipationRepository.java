package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.volunteeractivity.VolunteerParticipation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VolunteerParticipationRepository extends JpaRepository<VolunteerParticipation, String> {
    List<VolunteerParticipation> findByVolunteerIdOrderByApprovedAtDesc(String volunteerId);
}
