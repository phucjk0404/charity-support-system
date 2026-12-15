package com.ooad.charity.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * AuditLogger — Business Services::Security (Identify Design Elements Bảng 3,
 * Architecture Handbook Mục 2.3.6 & Describe Distribution Architecture Mục 2.2.2.2).
 * Ghi nhật ký kiểm toán các thao tác bảo mật, xét duyệt, tài chính và thử lại hệ thống ngoài.
 */
@Slf4j
@Component
public class AuditLogger {

    public void log(String actor, String action, String targetId, String detail) {
        log.info("[AUDIT] time={} | actor={} | action={} | target={} | detail={}",
                LocalDateTime.now(), actor, action, targetId, detail);
    }
}
