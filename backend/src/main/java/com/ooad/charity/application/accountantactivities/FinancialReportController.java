package com.ooad.charity.application.accountantactivities;

import com.ooad.charity.common.ApiResponse;
import com.ooad.charity.common.BusinessException;
import com.ooad.charity.domain.campaign.Campaign;
import com.ooad.charity.domain.finance.FinancialReport;
import com.ooad.charity.persistence.CampaignDB;
import com.ooad.charity.persistence.FinanceDB;
import com.ooad.charity.utilities.ReportExportService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * FinancialReportController — Application::AccountantActivities (UC 2.17: Lập báo cáo tài chính).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/finance/reports")
@PreAuthorize("hasRole('ACCOUNTANT')")
@RequiredArgsConstructor
public class FinancialReportController {

    private final CampaignDB campaignDB;
    private final FinanceDB financeDB;
    private final ReportExportService reportExportService;

    @GetMapping
    public ApiResponse<List<FinancialReport>> listReports() {
        return ApiResponse.ok(financeDB.getAllReports());
    }

    @PostMapping
    @Transactional
    public ApiResponse<FinancialReport> generateReport(
            Authentication auth,
            @RequestBody GenerateReportRequest req
    ) {
        List<Campaign> targets = (req.getCampaignId() == null || "ALL".equalsIgnoreCase(req.getCampaignId()))
                ? campaignDB.getAllCampaigns()
                : campaignDB.getCampaignById(req.getCampaignId()).map(List::of).orElse(List.of());

        BigDecimal totalIncome = targets.stream()
                .map(Campaign::getCollectedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalExpense = targets.stream()
                .map(c -> financeDB.sumExpensesByCampaign(c.getCampaignId()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        FinancialReport report = FinancialReport.builder()
                .reportId("RPT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .campaignScope(req.getCampaignScope() != null ? req.getCampaignScope() : "Toàn bộ chiến dịch")
                .fromDate(req.getFromDate() != null ? req.getFromDate() : LocalDateTime.now().minusMonths(3))
                .toDate(req.getToDate() != null ? req.getToDate() : LocalDateTime.now())
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .balanceDifference(totalIncome.subtract(totalExpense))
                .createdAt(LocalDateTime.now())
                .createdBy(auth.getName())
                .build();

        return ApiResponse.ok("Lập báo cáo tài chính thành công.", financeDB.saveReport(report));
    }

    @GetMapping("/{reportId}/export")
    public ResponseEntity<byte[]> exportCsv(@PathVariable String reportId) {
        FinancialReport report = financeDB.getAllReports().stream()
                .filter(r -> r.getReportId().equals(reportId))
                .findFirst()
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo."));

        byte[] csv = reportExportService.exportReportAsCsv(report);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + reportId + ".csv")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }

    @Data
    public static class GenerateReportRequest {
        private String campaignId;
        private String campaignScope;
        private LocalDateTime fromDate;
        private LocalDateTime toDate;
    }
}
