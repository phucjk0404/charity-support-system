package com.ooad.charity.common;

import org.springframework.stereotype.Component;

/**
 * Lớp chuyển tiếp tương thích ngược cho các nhánh feature đang import com.ooad.charity.common.AuditLogger.
 * Lớp chính thức theo Identify Design Elements (Bảng 3) là {@link com.ooad.charity.security.AuditLogger}.
 */
@Deprecated
@Component("legacyCommonAuditLogger")
public class AuditLogger {

    private final com.ooad.charity.security.AuditLogger delegate;

    public AuditLogger(com.ooad.charity.security.AuditLogger delegate) {
        this.delegate = delegate;
    }

    public void log(String actor, String action, String targetId, String detail) {
        delegate.log(actor, action, targetId, detail);
    }
}
