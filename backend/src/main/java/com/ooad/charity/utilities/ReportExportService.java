package com.ooad.charity.utilities;

import com.ooad.charity.domain.finance.FinancialReport;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * ReportExportService — Tiện ích xuất báo cáo tài chính (Business Services::Utilities).
 */
@Service
public class ReportExportService {

    public byte[] exportReportAsCsv(FinancialReport report) {
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM để mở tiếng Việt chuẩn trên Excel
        sb.append("MaBaoCao,PhamViChienDich,TuNgay,DenNgay,TongThu,TongChi,ChenhLech,NguoiLap\n");
        sb.append(String.format("\"%s\",\"%s\",\"%s\",\"%s\",%s,%s,%s,\"%s\"\n",
                report.getReportId(),
                report.getCampaignScope().replace("\"", "\"\""),
                report.getFromDate(),
                report.getToDate(),
                report.getTotalIncome(),
                report.getTotalExpense(),
                report.getBalanceDifference(),
                report.getCreatedBy()));
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }
}
