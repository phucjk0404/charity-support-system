package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.support.SupportRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SupportRequestRepository extends JpaRepository<SupportRequest, String> {
    List<SupportRequest> findByBeneficiaryIdOrderBySubmittedAtDesc(String beneficiaryId);
    List<SupportRequest> findByReviewStatusOrderBySubmittedAtAsc(String reviewStatus);
    List<SupportRequest> findAllByOrderBySubmittedAtDesc();
    boolean existsByBeneficiaryIdAndCampaignId(String beneficiaryId, String campaignId);
    boolean existsByBeneficiaryIdAndCampaignIdAndReviewStatusIn(
            String beneficiaryId, String campaignId, Collection<String> statuses
    );
}
