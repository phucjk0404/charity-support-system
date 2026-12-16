package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.support.SupportReceipt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupportReceiptRepository extends JpaRepository<SupportReceipt, String> {
    List<SupportReceipt> findByCampaignIdOrderByReceivedAtDesc(String campaignId);
    List<SupportReceipt> findByBeneficiaryIdOrderByReceivedAtDesc(String beneficiaryId);
}
