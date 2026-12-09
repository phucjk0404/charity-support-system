package com.ooad.charity.persistence;

import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.user.Volunteer;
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
 * VolunteerActivityDB — DAO của gói Domain::VolunteerActivity (UC 2.7, 2.8, 2.9, 2.15).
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

    public List<VolunteerRegistration> getAllRegistrations() {
        return entityManager.createQuery(
                "SELECT r FROM VolunteerRegistration r ORDER BY r.registeredAt DESC",
                VolunteerRegistration.class
        ).getResultList();
    }

    public List<VolunteerRegistration> getRegistrationsByStatus(String status) {
        return entityManager.createQuery(
                "SELECT r FROM VolunteerRegistration r WHERE r.reviewStatus = :status ORDER BY r.registeredAt DESC",
                VolunteerRegistration.class
        ).setParameter("status", status.toUpperCase()).getResultList();
    }

    @Transactional
    public VolunteerParticipation saveParticipation(VolunteerParticipation participation) {
        return participationRepository.save(participation);
    }

    public Optional<VolunteerParticipation> getParticipationById(String participationId) {
        return participationRepository.findById(participationId);
    }

    public List<VolunteerParticipation> getParticipationsByVolunteer(String volunteerId) {
        return participationRepository.findByVolunteerIdOrderByApprovedAtDesc(volunteerId);
    }

    // --- Truy vấn mở rộng cho Mảng 4 (dùng entityManager của lớp cha DB, không đụng UserDB/CampaignDB) ---

    public Optional<Volunteer> getVolunteerProfile(String volunteerId) {
        return retrieve(Volunteer.class, volunteerId);
    }

    @Transactional
    public Volunteer upsertVolunteerProfile(Volunteer volunteer) {
        return update(volunteer);
    }

    public List<Campaign> getOpenVolunteerCampaigns() {
        return entityManager.createQuery(
                """
                SELECT c FROM Campaign c
                WHERE c.status = 'OPEN'
                  AND c.acceptingVolunteers = true
                  AND c.approvedVolunteers < c.maxVolunteers
                ORDER BY c.startDate ASC
                """,
                Campaign.class
        ).getResultList();
    }
}
