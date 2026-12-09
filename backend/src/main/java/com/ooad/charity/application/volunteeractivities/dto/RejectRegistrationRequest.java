package com.ooad.charity.application.volunteeractivities.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class RejectRegistrationRequest {
    @NotBlank(message = "Vui lòng nhập lý do từ chối đăng ký")
    private String rejectionReason;
}