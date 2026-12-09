package com.ooad.charity.application.accountantactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * IncomeExpenseAggregationController — Application::AccountantActivities (UC 2.20: Tổng hợp dữ liệu thu, chi).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/finance/aggregation")
@PreAuthorize("hasRole('ACCOUNTANT')")
@RequiredArgsConstructor
public class IncomeExpenseAggregationController {

    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;

    @GetMapping
    public ApiResponse<Map<String, Object>> aggregate(@RequestParam(required = false) String campaignId) {
        List<Campaign> targets = (campaignId == null || campaignId.isBlank() || "ALL".equalsIgnoreCase(campaignId))
                ? campaignDB.getAllCampaigns()
                : campaignDB.getCampaignById(campaignId).map(List::of).orElse(List.of());

        BigDecimal totalIncome = targets.stream()
                .map(Campaign::getCollectedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalExpense = targets.stream()
                .map(c -> financeDB.sumExpensesByCampaign(c.getCampaignId()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal balance = totalIncome.subtract(totalExpense);

        return ApiResponse.ok(Map.of(
                "campaignCount", targets.size(),
                "totalIncome", totalIncome,
                "totalExpense", totalExpense,
                "balanceDifference", balance,
                "expenses", financeDB.getAllExpenses()
        ));
    }

    @PostMapping("/expenses")
    public ApiResponse<Expense> recordExpense(Authentication auth, @RequestBody Expense expense) {
        if (expense.getExpenseId() == null || expense.getExpenseId().isBlank()) {
            expense.setExpenseId("EXP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        }
        if (expense.getRecordedAt() == null) {
            expense.setRecordedAt(LocalDateTime.now());
        }
        if (expense.getRecordedBy() == null || expense.getRecordedBy().isBlank()) {
            expense.setRecordedBy(auth.getName());
        }
        return ApiResponse.ok("Đã ghi nhận khoản chi.", financeDB.saveExpense(expense));
    }
}
