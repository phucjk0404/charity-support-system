package com.ooad.charity.persistence;

import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.finance.FinancialReport;
import com.ooad.charity.persistence.repo.ExpenseRepository;
import com.ooad.charity.persistence.repo.FinancialReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/**
 * FinanceDB — DAO của gói Domain::Finance.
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

    @Transactional
    public FinancialReport saveReport(FinancialReport report) {
        return reportRepository.save(report);
    }

    public List<FinancialReport> getAllReports() {
        return reportRepository.findAllByOrderByCreatedAtDesc();
    }
}
