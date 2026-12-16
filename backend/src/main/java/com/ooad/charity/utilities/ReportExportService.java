package com.ooad.charity.utilities;

import com.ooad.charity.domain.finance.FinancialReport;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

/**
 * ReportExportService — Tiện ích xuất báo cáo tài chính (Business Services::Utilities — UC 2.17).
 * Chỉ phụ thuộc tầng Domain (FinancialReport), không phụ thuộc ngược lên tầng Application
 * để bảo toàn 19 quan hệ phụ thuộc 1 chiều trong Architecture Handbook Mục 2.2.
 */
@Service
public class ReportExportService {

    public record ExportDonationRow(
            String donationId,
            String campaignId,
            String campaignName,
            String donorName,
            String transactionId,
            BigDecimal amount,
            LocalDateTime donatedAt,
            String message
    ) {
    }

    public record ExportExpenseRow(
            String expenseId,
            String campaignId,
            String campaignName,
            String purpose,
            BigDecimal amount,
            String recordedBy,
            String recordedByName,
            LocalDateTime recordedAt
    ) {
    }

    public byte[] exportReportAsCsv(FinancialReport report) {
        return exportReportAsCsv(report, report.getCreatedBy(), List.of(), List.of());
    }

    public byte[] exportReportAsCsv(
            FinancialReport report,
            String createdByName,
            List<ExportDonationRow> donations,
            List<ExportExpenseRow> expenses
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM để mở tiếng Việt chuẩn trên Excel
        sb.append("MaBaoCao,PhamViChienDich,TuNgay,DenNgay,TongThu,TongChi,ChenhLech,NguoiLap,ThoiGianLap\n");
        sb.append(String.format("%s,%s,%s,%s,%s,%s,%s,%s,%s\n",
                csv(report.getReportId()),
                csv(report.getCampaignScope()),
                csv(String.valueOf(report.getFromDate())),
                csv(String.valueOf(report.getToDate())),
                report.getTotalIncome(),
                report.getTotalExpense(),
                report.getBalanceDifference(),
                csv(createdByName != null ? createdByName : report.getCreatedBy()),
                csv(String.valueOf(report.getCreatedAt()))));

        if (donations != null && !donations.isEmpty()) {
            sb.append("\nCHI TIET QUYEN GOP DA XAC NHAN\n");
            sb.append("MaQuyenGop,MaChienDich,TenChienDich,NhaHaoTam,MaGiaoDich,SoTien,ThoiGian,LoiNhan\n");
            for (ExportDonationRow d : donations) {
                sb.append(String.format("%s,%s,%s,%s,%s,%s,%s,%s\n",
                        csv(d.donationId()),
                        csv(d.campaignId()),
                        csv(d.campaignName()),
                        csv(d.donorName()),
                        csv(d.transactionId()),
                        d.amount(),
                        csv(String.valueOf(d.donatedAt())),
                        csv(d.message())));
            }
        }

        if (expenses != null && !expenses.isEmpty()) {
            sb.append("\nCHI TIET KHOAN CHI DA HACH TOAN\n");
            sb.append("MaKhoanChi,MaChienDich,TenChienDich,MucDichChi,SoTien,NguoiGhiNhan,ThoiGian\n");
            for (ExportExpenseRow e : expenses) {
                sb.append(String.format("%s,%s,%s,%s,%s,%s,%s\n",
                        csv(e.expenseId()),
                        csv(e.campaignId()),
                        csv(e.campaignName()),
                        csv(e.purpose()),
                        e.amount(),
                        csv(e.recordedByName() != null ? e.recordedByName() : e.recordedBy()),
                        csv(String.valueOf(e.recordedAt()))));
            }
        }

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String csv(String value) {
        if (value == null) return "\"\"";
        return "\"" + value.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ") + "\"";
    }
}
