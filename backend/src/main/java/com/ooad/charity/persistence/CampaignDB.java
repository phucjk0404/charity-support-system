package com.ooad.charity.persistence;

import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.campaign.PaymentTransaction;
import com.ooad.charity.persistence.repo.CampaignRepository;
import com.ooad.charity.persistence.repo.DonationRepository;
import com.ooad.charity.persistence.repo.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * CampaignDB — DAO của gói Domain::Campaign (Architecture Handbook Mục 2.3.2 & 2.3.4).
 */
@Repository
@RequiredArgsConstructor
public class CampaignDB extends DB {

    private final CampaignRepository campaignRepository;
    private final DonationRepository donationRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;

    public List<Campaign> getAllCampaigns() {
        return campaignRepository.findAll();
    }

    public List<Campaign> searchCampaigns(String keyword, String category, String status) {
        String kw = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        String cat = (category == null || category.isBlank() || "ALL".equalsIgnoreCase(category.trim()))
                ? null : category.trim();
        String st = (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status.trim()))
                ? null : status.trim().toUpperCase();
        return campaignRepository.searchCampaigns(kw, cat, st);
    }

    public List<Campaign> getOpenDonationCampaigns() {
        return campaignRepository.findAll().stream()
                .filter(c -> "OPEN".equalsIgnoreCase(c.getStatus()) && c.isAcceptingDonations())
                .toList();
    }

    public List<Campaign> getOpenSupportCampaigns() {
        return campaignRepository.findAll().stream()
                .filter(c -> "OPEN".equalsIgnoreCase(c.getStatus()) && c.isAcceptingSupportRequests())
                .toList();
    }

    public List<String> getDistinctCategories() {
        return campaignRepository.findDistinctCategories();
    }

    public boolean existsCampaignById(String campaignId) {
        return campaignRepository.existsByCampaignId(campaignId);
    }

    public long countConfirmedDonations() {
        Long count = entityManager.createQuery(
                "SELECT COUNT(d) FROM Donation d WHERE d.confirmed = true",
                Long.class
        ).getSingleResult();
        return count != null ? count : 0L;
    }

    public long countConfirmedDonationsByCampaign(String campaignId) {
        Long count = entityManager.createQuery(
                "SELECT COUNT(d) FROM Donation d WHERE d.campaignId = :campaignId AND d.confirmed = true",
                Long.class
        ).setParameter("campaignId", campaignId).getSingleResult();
        return count != null ? count : 0L;
    }

    public Optional<Campaign> getCampaignById(String campaignId) {
        return campaignRepository.findById(campaignId);
    }

    @Transactional
    public Campaign save(Campaign campaign) {
        return campaignRepository.save(campaign);
    }

    /** Kiểm tra Idempotency & trạng thái kết thúc (SUCCESS/FAILED/ABNORMAL) chống xử lý trùng hoặc chuyển sai từ FAILED. */
    public boolean isAlreadyProcessed(String transactionId) {
        return paymentTransactionRepository.findById(transactionId)
                .map(tx -> {
                    String s = tx.getPaymentStatus();
                    return "SUCCESS".equalsIgnoreCase(s)
                            || "FAILED".equalsIgnoreCase(s)
                            || "ABNORMAL".equalsIgnoreCase(s);
                })
                .orElse(false);
    }

    @Transactional
    public PaymentTransaction savePaymentTransaction(PaymentTransaction tx) {
        return paymentTransactionRepository.save(tx);
    }

    public Optional<PaymentTransaction> getPaymentTransaction(String transactionId) {
        return paymentTransactionRepository.findById(transactionId);
    }

    public List<PaymentTransaction> findPendingRetryTransactions() {
        return paymentTransactionRepository.findByPaymentStatus("PENDING_RETRY");
    }

    @Transactional
    public Donation saveDonation(Donation donation) {
        return donationRepository.save(donation);
    }

    public Optional<Donation> getDonationById(String donationId) {
        return donationRepository.findById(donationId);
    }

    public Optional<Donation> findDonationByTransactionId(String transactionId) {
        return donationRepository.findByTransactionId(transactionId);
    }

    public List<Donation> getDonationsByDonor(String donorAccountId) {
        return donationRepository.findByDonorAccountIdOrderByDonatedAtDesc(donorAccountId);
    }

    public List<Donation> getConfirmedDonationsByCampaign(String campaignId) {
        return donationRepository.findByCampaignIdAndConfirmedTrueOrderByDonatedAtDesc(campaignId);
    }
}
