package com.ooad.charity.utilities;

import com.ooad.charity.application.accountantactivities.dto.AggregatedDonationItemDTO;
import com.ooad.charity.application.accountantactivities.dto.AggregatedExpenseItemDTO;
import com.ooad.charity.domain.finance.FinancialReport;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * ReportExportService — Tiện ích xuất báo cáo tài chính (Business Services::Utilities — UC 2.17).
 */
@Service
public class ReportExportService {

    public byte[] exportReportAsCsv(FinancialReport report) {
        return exportReportAsCsv(report, report.getCreatedBy(), List.of(), List.of());
    }

    public byte[] exportReportAsCsv(
            FinancialReport report,
            String createdByName,
            List<AggregatedDonationItemDTO> donations,
            List<AggregatedExpenseItemDTO> expenses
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
            for (AggregatedDonationItemDTO d : donations) {
                sb.append(String.format("%s,%s,%s,%s,%s,%s,%s,%s\n",
                        csv(d.getDonationId()),
                        csv(d.getCampaignId()),
                        csv(d.getCampaignName()),
                        csv(d.getDonorName()),
                        csv(d.getTransactionId()),
                        d.getAmount(),
                        csv(String.valueOf(d.getDonatedAt())),
                        csv(d.getMessage())));
            }
        }

        if (expenses != null && !expenses.isEmpty()) {
            sb.append("\nCHI TIET KHOAN CHI DA HACH TOAN\n");
            sb.append("MaKhoanChi,MaChienDich,TenChienDich,MucDichChi,SoTien,NguoiGhiNhan,ThoiGian\n");
            for (AggregatedExpenseItemDTO e : expenses) {
                sb.append(String.format("%s,%s,%s,%s,%s,%s,%s\n",
                        csv(e.getExpenseId()),
                        csv(e.getCampaignId()),
                        csv(e.getCampaignName()),
                        csv(e.getPurpose()),
                        e.getAmount(),
                        csv(e.getRecordedByName() != null ? e.getRecordedByName() : e.getRecordedBy()),
                        csv(String.valueOf(e.getRecordedAt()))));
            }
        }

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String csv(String value) {
        if (value == null) return "\"\"";
        return "\"" + value.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ") + "\"";
    }
}
