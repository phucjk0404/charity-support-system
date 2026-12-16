package com.ooad.charity.application.accountantactivities.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/** Request DTO ghi nhận khoản chi mới cho chiến dịch (UC 2.20). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecordExpenseRequest {

    @NotBlank(message = "Vui lòng chọn chiến dịch.")
    private String campaignId;

    @NotNull(message = "Số tiền chi không được để trống.")
    @DecimalMin(value = "1", message = "Số tiền chi phải lớn hơn 0.")
    private BigDecimal amount;

    @NotBlank(message = "Mục đích chi và số hóa đơn không được để trống.")
    @Size(max = 500, message = "Mục đích chi tối đa 500 ký tự.")
    private String purpose;

    /** Tùy chọn thời điểm ghi nhận (YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm:ss); bỏ trống lấy thời gian hiện tại. */
    private String recordedAt;
}
