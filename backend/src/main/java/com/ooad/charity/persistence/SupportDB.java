package com.ooad.charity.persistence;

import com.ooad.charity.domain.support.SupportReceipt;
import com.ooad.charity.domain.support.SupportRequest;
import com.ooad.charity.persistence.repo.SupportReceiptRepository;
import com.ooad.charity.persistence.repo.SupportRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * SupportDB — DAO của gói Domain::Support.
 */
@Repository
@RequiredArgsConstructor
public class SupportDB extends DB {

    private final SupportRequestRepository requestRepository;
    private final SupportReceiptRepository receiptRepository;

    @Transactional
    public SupportRequest saveRequest(SupportRequest request) {
        return requestRepository.save(request);
    }

    public Optional<SupportRequest> getRequestById(String requestId) {
        return requestRepository.findById(requestId);
    }

    public List<SupportRequest> getRequestsByBeneficiary(String beneficiaryId) {
        return requestRepository.findByBeneficiaryIdOrderBySubmittedAtDesc(beneficiaryId);
    }

    public List<SupportRequest> getPendingRequests() {
        return requestRepository.findByReviewStatusOrderBySubmittedAtAsc("PENDING");
    }

    public boolean hasExistingRequest(String beneficiaryId, String campaignId) {
        return requestRepository.existsByBeneficiaryIdAndCampaignId(beneficiaryId, campaignId);
    }

    @Transactional
    public SupportReceipt saveReceipt(SupportReceipt receipt) {
        return receiptRepository.save(receipt);
    }

    public List<SupportReceipt> getAllReceipts() {
        return receiptRepository.findAll();
    }
}
