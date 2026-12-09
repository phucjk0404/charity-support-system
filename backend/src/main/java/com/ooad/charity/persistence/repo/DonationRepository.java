package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.campaign.Donation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface DonationRepository extends JpaRepository<Donation, String> {
    List<Donation> findByDonorAccountIdOrderByDonatedAtDesc(String donorAccountId);
    List<Donation> findByCampaignIdAndConfirmedTrueOrderByDonatedAtDesc(String campaignId);
    Optional<Donation> findByTransactionId(String transactionId);
    List<Donation> findByConfirmedTrueAndDonatedAtBetween(LocalDateTime from, LocalDateTime to);
}
