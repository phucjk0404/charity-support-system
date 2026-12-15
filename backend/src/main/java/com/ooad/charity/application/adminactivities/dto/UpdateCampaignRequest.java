package com.ooad.charity.application.adminactivities.dto;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * UpdateCampaignRequest — Request DTO cho luồng cập nhật chiến dịch đang mở (UC 2.16).
 * Hỗ trợ cập nhật đầy đủ hoặc từng phần (partial update) và kiểm tra khóa lạc quan (version).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateCampaignRequest {

    @Size(max = 255, message = "Tên chiến dịch tối đa 255 ký tự.")
    private String campaignName;

    @Size(max = 100, message = "Danh mục chiến dịch tối đa 100 ký tự.")
    private String category;

    private String description;

    @Size(max = 255, message = "Địa điểm triển khai tối đa 255 ký tự.")
    private String location;

    @Size(max = 255, message = "Nhóm đối tượng thụ hưởng tối đa 255 ký tự.")
    private String targetBeneficiaryGroup;

    @DecimalMin(value = "1", message = "Mục tiêu tài chính phải lớn hơn 0.")
    private BigDecimal targetAmount;

    @JsonDeserialize(using = FlexibleLocalDateTimeDeserializer.class)
    private LocalDateTime startDate;

    @JsonDeserialize(using = FlexibleLocalDateTimeDeserializer.class)
    private LocalDateTime endDate;

    @Min(value = 0, message = "Chỉ tiêu tình nguyện viên không được âm.")
    private Integer maxVolunteers;

    private Boolean acceptingDonations;
    private Boolean acceptingVolunteers;
    private Boolean acceptingSupportRequests;

    /** Phiên bản khóa lạc quan gửi từ client để chống ghi đè đồng thời. */
    private Integer version;
}
