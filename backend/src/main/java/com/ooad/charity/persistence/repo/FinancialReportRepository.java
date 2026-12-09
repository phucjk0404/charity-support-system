package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.finance.FinancialReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FinancialReportRepository extends JpaRepository<FinancialReport, String> {
    List<FinancialReport> findAllByOrderByCreatedAtDesc();
}
