package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.volunteeractivity.VolunteerRegistration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VolunteerRegistrationRepository extends JpaRepository<VolunteerRegistration, String> {
    List<VolunteerRegistration> findByVolunteerIdOrderByRegisteredAtDesc(String volunteerId);
    List<VolunteerRegistration> findByReviewStatusOrderByRegisteredAtAsc(String reviewStatus);
    boolean existsByCampaignIdAndVolunteerIdAndReviewStatusNot(String campaignId, String volunteerId, String status);
}
