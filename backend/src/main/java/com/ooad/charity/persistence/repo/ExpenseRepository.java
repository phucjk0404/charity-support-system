package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.finance.Expense;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, String> {
    List<Expense> findByCampaignIdOrderByRecordedAtDesc(String campaignId);
    List<Expense> findByRecordedAtBetween(LocalDateTime from, LocalDateTime to);
}
