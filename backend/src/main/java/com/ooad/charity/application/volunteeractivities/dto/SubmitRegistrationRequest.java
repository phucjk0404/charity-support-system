package com.ooad.charity.application.volunteeractivities.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SubmitRegistrationRequest {
    @NotBlank(message = "Vui lòng chọn chiến dịch")
    private String campaignId;

    @NotBlank(message = "Vui lòng nhập kỹ năng tham gia")
    private String skills;

    @NotBlank(message = "Vui lòng nhập thời gian có thể tham gia")
    private String availability;

    private String note;
}