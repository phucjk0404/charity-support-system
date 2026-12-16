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
        return requestRepository.saveAndFlush(request);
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

    public List<SupportRequest> getRequestsByStatus(String status) {
        if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) {
            return requestRepository.findAllByOrderBySubmittedAtDesc();
        }
        return requestRepository.findByReviewStatusOrderBySubmittedAtAsc(status.trim().toUpperCase());
    }

    /** Chặn nộp trùng hồ sơ đang chờ duyệt (PENDING) hoặc đã được duyệt (APPROVED) trong cùng chiến dịch. */
    public boolean hasExistingRequest(String beneficiaryId, String campaignId) {
        return requestRepository.existsByBeneficiaryIdAndCampaignIdAndReviewStatusIn(
                beneficiaryId, campaignId, List.of("PENDING", "APPROVED")
        );
    }

    @Transactional
    public SupportReceipt saveReceipt(SupportReceipt receipt) {
        return receiptRepository.saveAndFlush(receipt);
    }

    public Optional<SupportReceipt> getReceiptById(String receiptId) {
        return receiptRepository.findById(receiptId);
    }

    public List<SupportReceipt> getReceiptsByBeneficiary(String beneficiaryId) {
        return receiptRepository.findByBeneficiaryIdOrderByReceivedAtDesc(beneficiaryId);
    }

    public List<SupportReceipt> getAllReceipts() {
        return receiptRepository.findAll();
    }
}
