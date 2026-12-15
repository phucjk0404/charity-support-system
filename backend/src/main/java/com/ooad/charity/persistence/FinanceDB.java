package com.ooad.charity.persistence;

import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.finance.FinancialReport;
import com.ooad.charity.persistence.repo.ExpenseRepository;
import com.ooad.charity.persistence.repo.FinancialReportRepository;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

/**
 * FinanceDB — DAO của gói Domain::Finance (UC 2.17 & UC 2.20).
 * Hỗ trợ truy vấn thu–chi theo phạm vi chiến dịch & khoảng thời gian,
 * đồng thời lưu/truy vết liên kết bảng trung gian financial_report_donation và financial_report_expense.
 */
@Repository
@RequiredArgsConstructor
public class FinanceDB extends DB {

    private final ExpenseRepository expenseRepository;
    private final FinancialReportRepository reportRepository;

    @Transactional
    public Expense saveExpense(Expense expense) {
        return expenseRepository.save(expense);
    }

    public List<Expense> getExpensesByCampaign(String campaignId) {
        return expenseRepository.findByCampaignIdOrderByRecordedAtDesc(campaignId);
    }

    public List<Expense> getAllExpenses() {
        return expenseRepository.findAll();
    }

    public BigDecimal sumExpensesByCampaign(String campaignId) {
        return expenseRepository.findByCampaignIdOrderByRecordedAtDesc(campaignId).stream()
                .map(Expense::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Truy vấn khoản quyên góp đã xác nhận (confirmed = true) theo chiến dịch & khoảng ngày (UC 2.20). */
    public List<Donation> findConfirmedDonations(String campaignId, LocalDateTime fromDate, LocalDateTime toDate) {
        StringBuilder jpql = new StringBuilder("SELECT d FROM Donation d WHERE d.confirmed = true");
        if (campaignId != null) {
            jpql.append(" AND d.campaignId = :campaignId");
        }
        if (fromDate != null) {
            jpql.append(" AND d.donatedAt >= :fromDate");
        }
        if (toDate != null) {
            jpql.append(" AND d.donatedAt <= :toDate");
        }
        jpql.append(" ORDER BY d.donatedAt DESC");

        TypedQuery<Donation> q = entityManager.createQuery(jpql.toString(), Donation.class);
        if (campaignId != null) q.setParameter("campaignId", campaignId);
        if (fromDate != null) q.setParameter("fromDate", fromDate);
        if (toDate != null) q.setParameter("toDate", toDate);
        return q.getResultList();
    }

    /** Truy vấn khoản chi (Expense) theo chiến dịch & khoảng ngày (UC 2.20). */
    public List<Expense> findExpenses(String campaignId, LocalDateTime fromDate, LocalDateTime toDate) {
        StringBuilder jpql = new StringBuilder("SELECT e FROM Expense e WHERE 1 = 1");
        if (campaignId != null) {
            jpql.append(" AND e.campaignId = :campaignId");
        }
        if (fromDate != null) {
            jpql.append(" AND e.recordedAt >= :fromDate");
        }
        if (toDate != null) {
            jpql.append(" AND e.recordedAt <= :toDate");
        }
        jpql.append(" ORDER BY e.recordedAt DESC");

        TypedQuery<Expense> q = entityManager.createQuery(jpql.toString(), Expense.class);
        if (campaignId != null) q.setParameter("campaignId", campaignId);
        if (fromDate != null) q.setParameter("fromDate", fromDate);
        if (toDate != null) q.setParameter("toDate", toDate);
        return q.getResultList();
    }

    @Transactional
    public FinancialReport saveReport(FinancialReport report) {
        return reportRepository.saveAndFlush(report);
    }

    public Optional<FinancialReport> getReportById(String reportId) {
        return reportRepository.findById(reportId);
    }

    public List<FinancialReport> getAllReports() {
        return reportRepository.findAllByOrderByCreatedAtDesc();
    }

    /** Lưu liên kết N-N giữa FinancialReport và Donation trong bảng financial_report_donation. */
    @Transactional
    public void linkReportDonations(String reportId, Collection<String> donationIds) {
        if (donationIds == null || donationIds.isEmpty()) return;
        for (String donationId : new LinkedHashSet<>(donationIds)) {
            entityManager.createNativeQuery(
                            "INSERT INTO financial_report_donation (report_id, donation_id) VALUES (:reportId, :donationId)")
                    .setParameter("reportId", reportId)
                    .setParameter("donationId", donationId)
                    .executeUpdate();
        }
    }

    /** Lưu liên kết N-N giữa FinancialReport và Expense trong bảng financial_report_expense. */
    @Transactional
    public void linkReportExpenses(String reportId, Collection<String> expenseIds) {
        if (expenseIds == null || expenseIds.isEmpty()) return;
        for (String expenseId : new LinkedHashSet<>(expenseIds)) {
            entityManager.createNativeQuery(
                            "INSERT INTO financial_report_expense (report_id, expense_id) VALUES (:reportId, :expenseId)")
                    .setParameter("reportId", reportId)
                    .setParameter("expenseId", expenseId)
                    .executeUpdate();
        }
    }

    @SuppressWarnings("unchecked")
    public List<String> getLinkedDonationIds(String reportId) {
        return entityManager.createNativeQuery(
                        "SELECT donation_id FROM financial_report_donation WHERE report_id = :reportId")
                .setParameter("reportId", reportId)
                .getResultList();
    }

    @SuppressWarnings("unchecked")
    public List<String> getLinkedExpenseIds(String reportId) {
        return entityManager.createNativeQuery(
                        "SELECT expense_id FROM financial_report_expense WHERE report_id = :reportId")
                .setParameter("reportId", reportId)
                .getResultList();
    }

    public List<Donation> getLinkedDonations(String reportId) {
        List<String> ids = getLinkedDonationIds(reportId);
        if (ids.isEmpty()) return List.of();
        return entityManager.createQuery(
                        "SELECT d FROM Donation d WHERE d.donationId IN :ids ORDER BY d.donatedAt DESC",
                        Donation.class)
                .setParameter("ids", ids)
                .getResultList();
    }

    public List<Expense> getLinkedExpenses(String reportId) {
        List<String> ids = getLinkedExpenseIds(reportId);
        if (ids.isEmpty()) return List.of();
        return entityManager.createQuery(
                        "SELECT e FROM Expense e WHERE e.expenseId IN :ids ORDER BY e.recordedAt DESC",
                        Expense.class)
                .setParameter("ids", ids)
                .getResultList();
    }
}
