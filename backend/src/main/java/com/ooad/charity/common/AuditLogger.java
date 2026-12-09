package com.ooad.charity.common;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * AuditLogger — Ghi nhật ký kiểm toán các thao tác quan trọng (Architecture Handbook Mục 2.3.6).
 */
@Slf4j
@Component
public class AuditLogger {

    public void log(String actor, String action, String targetId, String detail) {
        log.info("[AUDIT] time={} | actor={} | action={} | target={} | detail={}",
                LocalDateTime.now(), actor, action, targetId, detail);
    }
}
