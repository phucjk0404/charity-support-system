package com.ooad.charity.application.accountantactivities.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Request DTO lập và lưu báo cáo tài chính (UC 2.17). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GenerateFinancialReportRequest {

    /** Mã chiến dịch cụ thể hoặc "ALL" cho toàn bộ chiến dịch. */
    private String campaignId;

    /** Nhãn phạm vi hiển thị (tùy chọn — tự suy diễn từ campaignId nếu bỏ trống). */
    private String campaignScope;

    @NotBlank(message = "Vui lòng chọn ngày bắt đầu kỳ báo cáo.")
    private String fromDate;

    @NotBlank(message = "Vui lòng chọn ngày kết thúc kỳ báo cáo.")
    private String toDate;
}
