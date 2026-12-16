package com.ooad.charity.application.accountantactivities;

import com.ooad.charity.application.accountantactivities.dto.FinancialReportDetailDTO;
import com.ooad.charity.application.accountantactivities.dto.FinancialReportSummaryDTO;
import com.ooad.charity.application.accountantactivities.dto.GenerateFinancialReportRequest;
import com.ooad.charity.application.accountantactivities.service.FinancialReportService;
import com.ooad.charity.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * FinancialReportController — Application::AccountantActivities (UC 2.17: Lập báo cáo tài chính).
 * Bao gồm («include») UC 2.20 Tổng hợp dữ liệu thu, chi và xuất báo cáo CSV qua ReportExportService.
 * Phân quyền: Chỉ Nhân viên kế toán (ACCOUNTANT).
 * Sở hữu: Mảng 5.
 */
@RestController
@RequestMapping("/api/finance/reports")
@PreAuthorize("hasRole('ACCOUNTANT')")
@RequiredArgsConstructor
public class FinancialReportController {

    private final FinancialReportService financialReportService;

    @GetMapping
    public ApiResponse<List<FinancialReportSummaryDTO>> listReports() {
        return ApiResponse.ok(financialReportService.listReports());
    }

    @GetMapping("/{reportId}")
    public ApiResponse<FinancialReportDetailDTO> getReportDetail(@PathVariable String reportId) {
        return ApiResponse.ok(financialReportService.getReportDetail(reportId));
    }

    @PostMapping
    public ApiResponse<FinancialReportDetailDTO> generateReport(
            Authentication auth,
            @Valid @RequestBody GenerateFinancialReportRequest req
    ) {
        FinancialReportDetailDTO created = financialReportService.generateReport(auth.getName(), req);
        return ApiResponse.ok("Lập và lưu báo cáo tài chính thành công.", created);
    }

    @GetMapping("/{reportId}/export")
    public ResponseEntity<byte[]> exportCsv(@PathVariable String reportId) {
        byte[] csv = financialReportService.exportReportCsv(reportId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + reportId + ".csv")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }
}
