package com.ooad.charity.persistence;

import com.ooad.charity.domain.volunteeractivity.VolunteerParticipation;
import com.ooad.charity.domain.volunteeractivity.VolunteerRegistration;
import com.ooad.charity.persistence.repo.VolunteerParticipationRepository;
import com.ooad.charity.persistence.repo.VolunteerRegistrationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * VolunteerActivityDB — DAO của gói Domain::VolunteerActivity.
 */
@Repository
@RequiredArgsConstructor
public class VolunteerActivityDB extends DB {

    private final VolunteerRegistrationRepository registrationRepository;
    private final VolunteerParticipationRepository participationRepository;

    public boolean hasActiveRegistration(String campaignId, String volunteerId) {
        return registrationRepository.existsByCampaignIdAndVolunteerIdAndReviewStatusNot(
                campaignId, volunteerId, "REJECTED"
        );
    }

    @Transactional
    public VolunteerRegistration saveRegistration(VolunteerRegistration registration) {
        return registrationRepository.save(registration);
    }

    public Optional<VolunteerRegistration> getRegistrationById(String registrationId) {
        return registrationRepository.findById(registrationId);
    }

    public List<VolunteerRegistration> getRegistrationsByVolunteer(String volunteerId) {
        return registrationRepository.findByVolunteerIdOrderByRegisteredAtDesc(volunteerId);
    }

    public List<VolunteerRegistration> getPendingRegistrations() {
        return registrationRepository.findByReviewStatusOrderByRegisteredAtAsc("PENDING");
    }

    @Transactional
    public VolunteerParticipation saveParticipation(VolunteerParticipation participation) {
        return participationRepository.save(participation);
    }

    public List<VolunteerParticipation> getParticipationsByVolunteer(String volunteerId) {
        return participationRepository.findByVolunteerIdOrderByApprovedAtDesc(volunteerId);
    }
}
