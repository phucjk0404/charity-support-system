package com.ooad.charity.application.accountantactivities.service;

import com.ooad.charity.application.accountantactivities.dto.*;
import com.ooad.charity.security.AuditLogger;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Donation;
import com.ooad.charity.domain.finance.Expense;
import com.ooad.charity.domain.finance.FinancialReport;
import com.ooad.charity.domain.user.Account;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.persistence.UserDB;
import com.ooad.charity.utilities.ReportExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * FinancialReportService — Nghiệp vụ UC 2.17 (Lập báo cáo tài chính).
 * Bao gồm («include») UC 2.20 qua IncomeExpenseAggregationService, kiểm tra phạm vi hợp lệ,
 * chặn lập báo cáo khi không có dữ liệu thu–chi, lưu FinancialReport và liên kết N-N
 * vào financial_report_donation & financial_report_expense để đối chiếu kiểm toán lâu dài.
 */
@Service
@RequiredArgsConstructor
public class FinancialReportService {

    private final FinanceDB financeDB;
    private final UserDB userDB;
    private final IncomeExpenseAggregationService aggregationService;
    private final ReportExportService reportExportService;
    private final AuditLogger auditLogger;

    @Transactional(readOnly = true)
    public List<FinancialReportSummaryDTO> listReports() {
        Map<String, String> accountCache = new HashMap<>();
        return financeDB.getAllReports().stream()
                .map(r -> FinancialReportSummaryDTO.builder()
                        .reportId(r.getReportId())
                        .campaignScope(r.getCampaignScope())
                        .fromDate(r.getFromDate())
                        .toDate(r.getToDate())
                        .totalIncome(r.getTotalIncome())
                        .totalExpense(r.getTotalExpense())
                        .balanceDifference(r.getBalanceDifference())
                        .createdAt(r.getCreatedAt())
                        .createdBy(r.getCreatedBy())
                        .createdByName(resolveAccountName(r.getCreatedBy(), accountCache))
                        .donationCount(financeDB.getLinkedDonationIds(r.getReportId()).size())
                        .expenseCount(financeDB.getLinkedExpenseIds(r.getReportId()).size())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public FinancialReportDetailDTO getReportDetail(String reportId) {
        FinancialReport report = financeDB.getReportById(reportId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo tài chính."));

        Map<String, String> campCache = new HashMap<>();
        Map<String, String> accCache = new HashMap<>();

        List<Donation> linkedDonations = financeDB.getLinkedDonations(reportId);
        List<Expense> linkedExpenses = financeDB.getLinkedExpenses(reportId);

        List<AggregatedDonationItemDTO> donationDTOs = linkedDonations.stream()
                .map(d -> aggregationService.toDonationDTO(d, campCache, accCache))
                .toList();
        List<AggregatedExpenseItemDTO> expenseDTOs = linkedExpenses.stream()
                .map(e -> aggregationService.toExpenseDTO(e, campCache, accCache))
                .toList();

        return FinancialReportDetailDTO.builder()
                .reportId(report.getReportId())
                .campaignScope(report.getCampaignScope())
                .fromDate(report.getFromDate())
                .toDate(report.getToDate())
                .totalIncome(report.getTotalIncome())
                .totalExpense(report.getTotalExpense())
                .balanceDifference(report.getBalanceDifference())
                .createdAt(report.getCreatedAt())
                .createdBy(report.getCreatedBy())
                .createdByName(resolveAccountName(report.getCreatedBy(), accCache))
                .donationCount(donationDTOs.size())
                .expenseCount(expenseDTOs.size())
                .donations(donationDTOs)
                .expenses(expenseDTOs)
                .build();
    }

    @Transactional
    public FinancialReportDetailDTO generateReport(String accountantId, GenerateFinancialReportRequest req) {
        LocalDateTime fromDate = aggregationService.parseDateTime(req.getFromDate(), false, "Ngày bắt đầu");
        LocalDateTime toDate = aggregationService.parseDateTime(req.getToDate(), true, "Ngày kết thúc");

        // Luồng thay thế 3.17.2.2.1: Phạm vi báo cáo không hợp lệ
        if (fromDate == null || toDate == null) {
            throw new BusinessException("Vui lòng chọn đầy đủ khoảng thời gian báo cáo (từ ngày và đến ngày).");
        }
        if (toDate.isBefore(fromDate)) {
            throw new BusinessException("Ngày bắt đầu không được sau ngày kết thúc.");
        }

        // «include» UC 2.20: Tổng hợp dữ liệu thu, chi
        IncomeExpenseAggregationDTO agg = aggregationService.aggregate(req.getCampaignId(), fromDate, toDate);

        // Luồng thay thế 3.17.2.2.3: Không có dữ liệu thu, chi trong phạm vi báo cáo
        if (!agg.isHasData()) {
            throw new BusinessException("Không có dữ liệu thu, chi nào trong phạm vi và khoảng thời gian báo cáo đã chọn.");
        }

        String scopeLabel = (req.getCampaignScope() != null && !req.getCampaignScope().isBlank())
                ? req.getCampaignScope().trim()
                : agg.getCampaignScope();

        String reportId = "RPT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        FinancialReport report = FinancialReport.builder()
                .reportId(reportId)
                .campaignScope(scopeLabel)
                .fromDate(fromDate)
                .toDate(toDate)
                .totalIncome(agg.getTotalIncome())
                .totalExpense(agg.getTotalExpense())
                .balanceDifference(agg.getBalanceDifference())
                .createdAt(LocalDateTime.now())
                .createdBy(accountantId)
                .build();

        FinancialReport saved = financeDB.saveReport(report);

        // Lưu liên kết kiểm toán N-N vào financial_report_donation & financial_report_expense
        List<String> donationIds = agg.getDonations().stream()
                .map(AggregatedDonationItemDTO::getDonationId)
                .toList();
        List<String> expenseIds = agg.getExpenses().stream()
                .map(AggregatedExpenseItemDTO::getExpenseId)
                .toList();
        financeDB.linkReportDonations(saved.getReportId(), donationIds);
        financeDB.linkReportExpenses(saved.getReportId(), expenseIds);

        auditLogger.log(accountantId, "GENERATE_FINANCIAL_REPORT", saved.getReportId(),
                "scope=" + scopeLabel + ", donations=" + donationIds.size() + ", expenses=" + expenseIds.size());

        return FinancialReportDetailDTO.builder()
                .reportId(saved.getReportId())
                .campaignScope(saved.getCampaignScope())
                .fromDate(saved.getFromDate())
                .toDate(saved.getToDate())
                .totalIncome(saved.getTotalIncome())
                .totalExpense(saved.getTotalExpense())
                .balanceDifference(saved.getBalanceDifference())
                .createdAt(saved.getCreatedAt())
                .createdBy(saved.getCreatedBy())
                .createdByName(resolveAccountName(saved.getCreatedBy(), new HashMap<>()))
                .donationCount(agg.getDonationCount())
                .expenseCount(agg.getExpenseCount())
                .donations(agg.getDonations())
                .expenses(agg.getExpenses())
                .build();
    }

    @Transactional(readOnly = true)
    public byte[] exportReportCsv(String reportId) {
        FinancialReport report = financeDB.getReportById(reportId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo tài chính."));
        FinancialReportDetailDTO detail = getReportDetail(reportId);
        List<ReportExportService.ExportDonationRow> donationRows = detail.getDonations().stream()
                .map(d -> new ReportExportService.ExportDonationRow(
                        d.getDonationId(),
                        d.getCampaignId(),
                        d.getCampaignName(),
                        d.getDonorName(),
                        d.getTransactionId(),
                        d.getAmount(),
                        d.getDonatedAt(),
                        d.getMessage()
                ))
                .toList();
        List<ReportExportService.ExportExpenseRow> expenseRows = detail.getExpenses().stream()
                .map(e -> new ReportExportService.ExportExpenseRow(
                        e.getExpenseId(),
                        e.getCampaignId(),
                        e.getCampaignName(),
                        e.getPurpose(),
                        e.getAmount(),
                        e.getRecordedBy(),
                        e.getRecordedByName(),
                        e.getRecordedAt()
                ))
                .toList();
        return reportExportService.exportReportAsCsv(
                report,
                detail.getCreatedByName(),
                donationRows,
                expenseRows
        );
    }

    private String resolveAccountName(String accountId, Map<String, String> cache) {
        if (accountId == null) return "";
        return cache.computeIfAbsent(accountId,
                id -> userDB.getAccountById(id).map(Account::getFullName).orElse(id));
    }
}
