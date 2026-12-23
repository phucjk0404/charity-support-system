package com.ooad.charity.application.accountantactivities.service;

import com.ooad.charity.application.accountantactivities.dto.*;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.persistence.UserDB;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.*;

/**
 * IncomeExpenseAggregationService — Nghiệp vụ UC 2.20 (Tổng hợp dữ liệu thu, chi).
 * Chỉ tính các khoản quyên góp đã xác nhận thanh toán thành công (confirmed = true)
 * và các khoản chi (Expense) trong đúng phạm vi chiến dịch & khoảng thời gian [fromDate, toDate].
 */
@Service
@RequiredArgsConstructor
public class IncomeExpenseAggregationService {

    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;
    private final UserDB userDB;
    private final AuditLogger auditLogger;

    @Transactional(readOnly = true)
    public IncomeExpenseAggregationDTO aggregate(String rawCampaignId, String rawFromDate, String rawToDate) {
        LocalDateTime fromDate = parseDateTime(rawFromDate, false, "Ngày bắt đầu");
        LocalDateTime toDate = parseDateTime(rawToDate, true, "Ngày kết thúc");
        return aggregate(rawCampaignId, fromDate, toDate);
    }

    @Transactional(readOnly = true)
    public IncomeExpenseAggregationDTO aggregate(String rawCampaignId, LocalDateTime fromDate, LocalDateTime toDate) {
        if (fromDate != null && toDate != null && toDate.isBefore(fromDate)) {
            throw new BusinessException("Ngày bắt đầu không được sau ngày kết thúc.");
        }

        boolean isAll = rawCampaignId == null || rawCampaignId.isBlank() || "ALL".equalsIgnoreCase(rawCampaignId.trim());
        String normalizedCampaignId = isAll ? null : rawCampaignId.trim();

        List<Campaign> targetCampaigns;
        String resolvedScope;
        if (isAll) {
            targetCampaigns = campaignDB.getAllCampaigns();
            resolvedScope = "Toàn bộ chiến dịch (" + targetCampaigns.size() + ")";
        } else {
            Campaign target = campaignDB.getCampaignById(normalizedCampaignId)
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND,
                            "Không tìm thấy chiến dịch '" + normalizedCampaignId + "' trong phạm vi báo cáo."));
            targetCampaigns = List.of(target);
            resolvedScope = target.getCampaignId() + " — " + target.getCampaignName();
        }

        Map<String, String> campaignNameMap = new LinkedHashMap<>();
        for (Campaign c : targetCampaigns) {
            campaignNameMap.put(c.getCampaignId(), c.getCampaignName());
        }

        // Chỉ truy xuất các khoản quyên góp đã xác nhận (confirmed = true) và các khoản chi trong [fromDate, toDate]
        List<Donation> donations = financeDB.findConfirmedDonations(normalizedCampaignId, fromDate, toDate);
        List<Expense> expenses = financeDB.findExpenses(normalizedCampaignId, fromDate, toDate);

        Map<String, String> accountNameCache = new HashMap<>();

        List<AggregatedDonationItemDTO> donationDTOs = donations.stream()
                .map(d -> toDonationDTO(d, campaignNameMap, accountNameCache))
                .toList();

        List<AggregatedExpenseItemDTO> expenseDTOs = expenses.stream()
                .map(e -> toExpenseDTO(e, campaignNameMap, accountNameCache))
                .toList();

        BigDecimal totalIncome = donations.stream()
                .map(d -> d.getAmount() != null ? d.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalExpense = expenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal balanceDifference = totalIncome.subtract(totalExpense);

        // Phân rã thu - chi theo từng chiến dịch phục vụ biểu đồ đối soát
        Map<String, List<Donation>> donationsByCamp = new HashMap<>();
        for (Donation d : donations) {
            donationsByCamp.computeIfAbsent(d.getCampaignId(), k -> new ArrayList<>()).add(d);
        }
        Map<String, List<Expense>> expensesByCamp = new HashMap<>();
        for (Expense e : expenses) {
            expensesByCamp.computeIfAbsent(e.getCampaignId(), k -> new ArrayList<>()).add(e);
        }

        List<CampaignFinanceBreakdownDTO> breakdowns = targetCampaigns.stream()
                .map(c -> {
                    List<Donation> cDons = donationsByCamp.getOrDefault(c.getCampaignId(), List.of());
                    List<Expense> cExps = expensesByCamp.getOrDefault(c.getCampaignId(), List.of());
                    BigDecimal inc = cDons.stream()
                            .map(d -> d.getAmount() != null ? d.getAmount() : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal exp = cExps.stream()
                            .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return CampaignFinanceBreakdownDTO.builder()
                            .campaignId(c.getCampaignId())
                            .campaignName(c.getCampaignName())
                            .totalIncome(inc)
                            .totalExpense(exp)
                            .balanceDifference(inc.subtract(exp))
                            .donationCount(cDons.size())
                            .expenseCount(cExps.size())
                            .build();
                })
                .toList();

        return IncomeExpenseAggregationDTO.builder()
                .campaignId(isAll ? "ALL" : normalizedCampaignId)
                .campaignScope(resolvedScope)
                .fromDate(fromDate)
                .toDate(toDate)
                .campaignCount(targetCampaigns.size())
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .balanceDifference(balanceDifference)
                .donationCount(donationDTOs.size())
                .expenseCount(expenseDTOs.size())
                .hasData(!donationDTOs.isEmpty() || !expenseDTOs.isEmpty())
                .campaignBreakdowns(breakdowns)
                .donations(donationDTOs)
                .expenses(expenseDTOs)
                .build();
    }

    @Transactional(readOnly = true)
    public List<AggregatedExpenseItemDTO> listExpenses(String rawCampaignId, String rawFromDate, String rawToDate) {
        LocalDateTime fromDate = parseDateTime(rawFromDate, false, "Ngày bắt đầu");
        LocalDateTime toDate = parseDateTime(rawToDate, true, "Ngày kết thúc");
        if (fromDate != null && toDate != null && toDate.isBefore(fromDate)) {
            throw new BusinessException("Ngày bắt đầu không được sau ngày kết thúc.");
        }
        String normalizedCampaignId = (rawCampaignId == null || rawCampaignId.isBlank()
                || "ALL".equalsIgnoreCase(rawCampaignId.trim())) ? null : rawCampaignId.trim();

        Map<String, String> campaignNameMap = new HashMap<>();
        campaignDB.getAllCampaigns().forEach(c -> campaignNameMap.put(c.getCampaignId(), c.getCampaignName()));
        Map<String, String> accountNameCache = new HashMap<>();

        return financeDB.findExpenses(normalizedCampaignId, fromDate, toDate).stream()
                .map(e -> toExpenseDTO(e, campaignNameMap, accountNameCache))
                .toList();
    }

    @Transactional
    public AggregatedExpenseItemDTO recordExpense(String accountantId, RecordExpenseRequest req) {
        Campaign campaign = campaignDB.getCampaignById(req.getCampaignId().trim())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch để ghi nhận khoản chi."));

        if (req.getAmount() == null || req.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Số tiền chi phải lớn hơn 0.");
        }
        if (req.getPurpose() == null || req.getPurpose().isBlank()) {
            throw new BusinessException("Mục đích chi và số hóa đơn không được để trống.");
        }

        BigDecimal collected = campaign.getCollectedAmount() != null ? campaign.getCollectedAmount() : BigDecimal.ZERO;
        BigDecimal alreadySpent = financeDB.sumExpensesByCampaign(campaign.getCampaignId());
        BigDecimal availableBalance = collected.subtract(alreadySpent);
        if (req.getAmount().compareTo(availableBalance) > 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST,
                    "Số tiền chi vượt quá số dư khả dụng hiện tại của chiến dịch.");
        }

        LocalDateTime recordedAt = (req.getRecordedAt() != null && !req.getRecordedAt().isBlank())
                ? parseDateTime(req.getRecordedAt(), false, "Thời gian ghi nhận")
                : LocalDateTime.now();

        Expense expense = Expense.builder()
                .expenseId("EXP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase())
                .campaignId(campaign.getCampaignId())
                .recordedBy(accountantId)
                .amount(req.getAmount())
                .purpose(req.getPurpose().trim())
                .recordedAt(recordedAt)
                .build();

        Expense saved = financeDB.saveExpense(expense);
        auditLogger.log(accountantId, "RECORD_EXPENSE", saved.getExpenseId(),
                "campaignId=" + campaign.getCampaignId() + ", amount=" + saved.getAmount());

        Map<String, String> campMap = new HashMap<>();
        campMap.put(campaign.getCampaignId(), campaign.getCampaignName());
        return toExpenseDTO(saved, campMap, new HashMap<>());
    }

    public AggregatedDonationItemDTO toDonationDTO(
            Donation d,
            Map<String, String> campaignNameMap,
            Map<String, String> accountNameCache
    ) {
        String campName = campaignNameMap.computeIfAbsent(d.getCampaignId(),
                id -> campaignDB.getCampaignById(id).map(Campaign::getCampaignName).orElse(id));
        String donorName = accountNameCache.computeIfAbsent(d.getDonorAccountId(),
                id -> userDB.getAccountById(id).map(Account::getFullName).orElse(id));
        return AggregatedDonationItemDTO.builder()
                .donationId(d.getDonationId())
                .campaignId(d.getCampaignId())
                .campaignName(campName)
                .donorAccountId(d.getDonorAccountId())
                .donorName(donorName)
                .transactionId(d.getTransactionId())
                .amount(d.getAmount())
                .message(d.getMessage())
                .donatedAt(d.getDonatedAt())
                .build();
    }

    public AggregatedExpenseItemDTO toExpenseDTO(
            Expense e,
            Map<String, String> campaignNameMap,
            Map<String, String> accountNameCache
    ) {
        String campName = campaignNameMap.computeIfAbsent(e.getCampaignId(),
                id -> campaignDB.getCampaignById(id).map(Campaign::getCampaignName).orElse(id));
        String recorderName = accountNameCache.computeIfAbsent(e.getRecordedBy(),
                id -> userDB.getAccountById(id).map(Account::getFullName).orElse(id));
        return AggregatedExpenseItemDTO.builder()
                .expenseId(e.getExpenseId())
                .campaignId(e.getCampaignId())
                .campaignName(campName)
                .amount(e.getAmount())
                .purpose(e.getPurpose())
                .recordedAt(e.getRecordedAt())
                .recordedBy(e.getRecordedBy())
                .recordedByName(recorderName)
                .build();
    }

    public LocalDateTime parseDateTime(String raw, boolean endOfDayIfDateOnly, String fieldLabel) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        try {
            if (trimmed.length() == 10) {
                LocalDate date = LocalDate.parse(trimmed);
                return endOfDayIfDateOnly ? date.atTime(LocalTime.of(23, 59, 59)) : date.atStartOfDay();
            }
            return LocalDateTime.parse(trimmed);
        } catch (DateTimeParseException ex) {
            throw new BusinessException(fieldLabel + " không đúng định dạng (hỗ trợ YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm:ss).");
        }
    }
}
