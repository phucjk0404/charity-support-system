package com.ooad.charity.application.adminactivities.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.ooad.charity.common.BusinessException;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;

/**
 * Hỗ trợ đọc cả định dạng ISO LocalDateTime ("2026-12-10T00:00:00") và ISO LocalDate ("2026-12-10")
 * từ biểu mẫu CampaignEditorForm hoặc Swagger UI.
 */
public class FlexibleLocalDateTimeDeserializer extends JsonDeserializer<LocalDateTime> {

    @Override
    public LocalDateTime deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
        String raw = p.getValueAsString();
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        try {
            if (trimmed.length() == 10) {
                return LocalDate.parse(trimmed).atStartOfDay();
            }
            return LocalDateTime.parse(trimmed);
        } catch (DateTimeParseException ex) {
            throw new BusinessException("Định dạng ngày giờ không hợp lệ: " + trimmed
                    + " (hỗ trợ YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm:ss).");
        }
    }
}
