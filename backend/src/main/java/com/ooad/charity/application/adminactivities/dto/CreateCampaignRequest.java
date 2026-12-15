package com.ooad.charity.application.adminactivities.dto;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * CreateCampaignRequest — Request DTO cho luồng tạo chiến dịch mới (UC 2.16).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateCampaignRequest {

    @Size(max = 32, message = "Mã chiến dịch tối đa 32 ký tự.")
    private String campaignId;

    @NotBlank(message = "Tên chiến dịch không được để trống.")
    @Size(max = 255, message = "Tên chiến dịch tối đa 255 ký tự.")
    private String campaignName;

    @NotBlank(message = "Danh mục chiến dịch không được để trống.")
    @Size(max = 100, message = "Danh mục chiến dịch tối đa 100 ký tự.")
    private String category;

    @NotBlank(message = "Mô tả chiến dịch không được để trống.")
    private String description;

    @NotBlank(message = "Địa điểm triển khai không được để trống.")
    @Size(max = 255, message = "Địa điểm triển khai tối đa 255 ký tự.")
    private String location;

    @NotBlank(message = "Nhóm đối tượng thụ hưởng không được để trống.")
    @Size(max = 255, message = "Nhóm đối tượng thụ hưởng tối đa 255 ký tự.")
    private String targetBeneficiaryGroup;

    @NotNull(message = "Mục tiêu tài chính không được để trống.")
    @DecimalMin(value = "1", message = "Mục tiêu tài chính phải lớn hơn 0.")
    private BigDecimal targetAmount;

    @NotNull(message = "Thời gian bắt đầu không được để trống.")
    @JsonDeserialize(using = FlexibleLocalDateTimeDeserializer.class)
    private LocalDateTime startDate;

    @NotNull(message = "Thời gian kết thúc không được để trống.")
    @JsonDeserialize(using = FlexibleLocalDateTimeDeserializer.class)
    private LocalDateTime endDate;

    @NotNull(message = "Chỉ tiêu tình nguyện viên không được để trống.")
    @Min(value = 0, message = "Chỉ tiêu tình nguyện viên không được âm.")
    private Integer maxVolunteers;

    private Boolean acceptingDonations;
    private Boolean acceptingVolunteers;
    private Boolean acceptingSupportRequests;
}
