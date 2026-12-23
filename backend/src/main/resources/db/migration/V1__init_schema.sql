-- =====================================================================
-- V1__init_schema.sql
-- Hệ thống Hỗ trợ Hoạt động Từ thiện (OOAD - Nhóm 5)
-- 16 bảng, 26 khóa ngoại, 5 chỉ mục bổ sung chuẩn hóa từ Tài liệu Thiết kế cơ sở dữ liệu AS03 (tương thích MySQL 8 & H2)
-- =====================================================================

-- 1. Account
CREATE TABLE account (
    account_id            VARCHAR(32)  NOT NULL,
    username              VARCHAR(50)  NOT NULL,
    password_hash         VARCHAR(255) NOT NULL,
    role                  VARCHAR(32)  NOT NULL,
    status                VARCHAR(32)  NOT NULL DEFAULT 'ACTIVE',
    full_name             VARCHAR(100) NOT NULL,
    email                 VARCHAR(100) NOT NULL,
    phone_number          VARCHAR(20)  NULL,
    failed_login_attempts INT          NOT NULL DEFAULT 0,
    locked_until          DATETIME     NULL,
    lock_reason           VARCHAR(255) NULL,
    totp_secret           VARCHAR(64)  NULL, -- Hỗ trợ cài đặt TOTP cho Admin/Accountant (Handbook Bảng 2)
    version               INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (account_id),
    CONSTRAINT uq_account_username UNIQUE (username),
    CONSTRAINT uq_account_email UNIQUE (email)
);

-- 2. SignInSession
CREATE TABLE sign_in_session (
    session_id       VARCHAR(64)  NOT NULL,
    account_id       VARCHAR(32)  NOT NULL,
    jwt_token        VARCHAR(512) NULL,
    created_at       DATETIME     NOT NULL,
    last_accessed_at DATETIME     NOT NULL, -- Hỗ trợ cài đặt idle timeout 30 phút (AS01 Mục 7.2)
    expires_at       DATETIME     NOT NULL,
    active           BOOLEAN      NOT NULL DEFAULT TRUE,
    PRIMARY KEY (session_id),
    CONSTRAINT fk_session_account FOREIGN KEY (account_id) REFERENCES account (account_id)
);

-- 3. Volunteer (mở rộng từ Account)
CREATE TABLE volunteer (
    volunteer_id VARCHAR(32)  NOT NULL,
    skills       TEXT         NULL,
    availability VARCHAR(255) NULL,
    PRIMARY KEY (volunteer_id),
    CONSTRAINT fk_volunteer_account FOREIGN KEY (volunteer_id) REFERENCES account (account_id)
);

-- 4. Beneficiary (mở rộng từ Account)
CREATE TABLE beneficiary (
    beneficiary_id       VARCHAR(32) NOT NULL,
    address              TEXT        NULL,
    circumstance_summary TEXT        NULL,
    PRIMARY KEY (beneficiary_id),
    CONSTRAINT fk_beneficiary_account FOREIGN KEY (beneficiary_id) REFERENCES account (account_id)
);

-- 5. Notification
CREATE TABLE notification (
    notification_id      VARCHAR(32)  NOT NULL,
    recipient_account_id VARCHAR(32)  NOT NULL,
    title                VARCHAR(255) NOT NULL,
    content              TEXT         NOT NULL,
    created_at           DATETIME     NOT NULL,
    sent_at              DATETIME     NULL,
    delivery_status      VARCHAR(32)  NOT NULL DEFAULT 'PENDING_RETRY',
    PRIMARY KEY (notification_id),
    CONSTRAINT fk_notification_account FOREIGN KEY (recipient_account_id) REFERENCES account (account_id)
);

-- 6. Campaign
CREATE TABLE campaign (
    campaign_id                VARCHAR(32)    NOT NULL,
    campaign_name              VARCHAR(255)   NOT NULL,
    category                   VARCHAR(100)   NOT NULL,
    description                TEXT           NULL,
    location                   VARCHAR(255)   NULL,
    target_beneficiary_group   VARCHAR(255)   NULL,
    target_amount              DECIMAL(15, 2) NOT NULL,
    collected_amount           DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    start_date                 DATETIME       NOT NULL,
    end_date                   DATETIME       NOT NULL,
    status                     VARCHAR(32)    NOT NULL DEFAULT 'OPEN',
    accepting_donations        BOOLEAN        NOT NULL DEFAULT TRUE,
    max_volunteers             INT            NOT NULL DEFAULT 0,
    approved_volunteers        INT            NOT NULL DEFAULT 0,
    accepting_volunteers       BOOLEAN        NOT NULL DEFAULT TRUE,
    accepting_support_requests BOOLEAN        NOT NULL DEFAULT TRUE,
    version                    INT            NOT NULL DEFAULT 0,
    PRIMARY KEY (campaign_id),
    CONSTRAINT chk_campaign_dates CHECK (end_date >= start_date)
);

-- 7. PaymentTransaction
CREATE TABLE payment_transaction (
    transaction_id VARCHAR(64)    NOT NULL,
    amount         DECIMAL(15, 2) NOT NULL,
    payment_status VARCHAR(32)    NOT NULL DEFAULT 'PENDING',
    signature      VARCHAR(255)   NULL,
    created_at     DATETIME       NOT NULL,
    updated_at     DATETIME       NOT NULL,
    PRIMARY KEY (transaction_id)
);

-- 8. Donation
CREATE TABLE donation (
    donation_id      VARCHAR(32)    NOT NULL,
    campaign_id      VARCHAR(32)    NOT NULL,
    donor_account_id VARCHAR(32)    NOT NULL,
    transaction_id   VARCHAR(64)    NOT NULL,
    amount           DECIMAL(15, 2) NOT NULL,
    message          VARCHAR(500)   NULL,
    donated_at       DATETIME       NOT NULL,
    confirmed        BOOLEAN        NOT NULL DEFAULT FALSE,
    PRIMARY KEY (donation_id),
    CONSTRAINT uq_donation_transaction UNIQUE (transaction_id),
    CONSTRAINT fk_donation_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id),
    CONSTRAINT fk_donation_account FOREIGN KEY (donor_account_id) REFERENCES account (account_id),
    CONSTRAINT fk_donation_transaction FOREIGN KEY (transaction_id) REFERENCES payment_transaction (transaction_id)
);

-- 9. VolunteerRegistration
CREATE TABLE volunteer_registration (
    registration_id  VARCHAR(32)  NOT NULL,
    campaign_id      VARCHAR(32)  NOT NULL,
    volunteer_id     VARCHAR(32)  NOT NULL,
    note             TEXT         NULL,
    registered_at    DATETIME     NOT NULL,
    review_status    VARCHAR(32)  NOT NULL DEFAULT 'PENDING',
    reviewed_at      DATETIME     NULL,
    reviewed_by      VARCHAR(32)  NULL,
    rejection_reason VARCHAR(500) NULL,
    version          INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (registration_id),
    CONSTRAINT fk_vreg_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id),
    CONSTRAINT fk_vreg_volunteer FOREIGN KEY (volunteer_id) REFERENCES volunteer (volunteer_id),
    CONSTRAINT fk_vreg_reviewer FOREIGN KEY (reviewed_by) REFERENCES account (account_id)
);

-- 10. VolunteerParticipation
CREATE TABLE volunteer_participation (
    participation_id     VARCHAR(32) NOT NULL,
    registration_id      VARCHAR(32) NOT NULL,
    campaign_id          VARCHAR(32) NOT NULL,
    volunteer_id         VARCHAR(32) NOT NULL,
    approved_at          DATETIME    NOT NULL,
    participation_status VARCHAR(32) NOT NULL DEFAULT 'ASSIGNED',
    PRIMARY KEY (participation_id),
    CONSTRAINT uq_vpart_registration UNIQUE (registration_id),
    CONSTRAINT fk_vpart_registration FOREIGN KEY (registration_id) REFERENCES volunteer_registration (registration_id),
    CONSTRAINT fk_vpart_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id),
    CONSTRAINT fk_vpart_volunteer FOREIGN KEY (volunteer_id) REFERENCES volunteer (volunteer_id)
);

-- 11. SupportRequest
CREATE TABLE support_request (
    request_id            VARCHAR(32)    NOT NULL,
    campaign_id           VARCHAR(32)    NOT NULL,
    beneficiary_id        VARCHAR(32)    NOT NULL,
    circumstance_detail   TEXT           NOT NULL,
    evidence_document_url VARCHAR(500)   NULL,
    requested_amount      DECIMAL(15, 2) NOT NULL,
    review_status         VARCHAR(32)    NOT NULL DEFAULT 'PENDING',
    reviewed_at           DATETIME       NULL,
    reviewed_by           VARCHAR(32)    NULL,
    rejection_reason      VARCHAR(500)   NULL,
    submitted_at          DATETIME       NOT NULL,
    version               INT            NOT NULL DEFAULT 0,
    PRIMARY KEY (request_id),
    CONSTRAINT fk_sreq_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id),
    CONSTRAINT fk_sreq_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES beneficiary (beneficiary_id),
    CONSTRAINT fk_sreq_reviewer FOREIGN KEY (reviewed_by) REFERENCES account (account_id)
);

-- 12. SupportReceipt
CREATE TABLE support_receipt (
    receipt_id     VARCHAR(32)    NOT NULL,
    request_id     VARCHAR(32)    NOT NULL,
    beneficiary_id VARCHAR(32)    NOT NULL,
    campaign_id    VARCHAR(32)    NOT NULL,
    support_amount DECIMAL(15, 2) NOT NULL,
    received_at    DATETIME       NOT NULL,
    support_note   VARCHAR(500)   NULL,
    PRIMARY KEY (receipt_id),
    CONSTRAINT uq_srec_request UNIQUE (request_id),
    CONSTRAINT fk_srec_request FOREIGN KEY (request_id) REFERENCES support_request (request_id),
    CONSTRAINT fk_srec_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES beneficiary (beneficiary_id),
    CONSTRAINT fk_srec_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id)
);

-- 13. Expense
CREATE TABLE expense (
    expense_id  VARCHAR(32)    NOT NULL,
    campaign_id VARCHAR(32)    NOT NULL,
    recorded_by VARCHAR(32)    NOT NULL,
    receipt_id  VARCHAR(32)    NULL,
    amount      DECIMAL(15, 2) NOT NULL,
    purpose     VARCHAR(500)   NOT NULL,
    recorded_at DATETIME       NOT NULL,
    PRIMARY KEY (expense_id),
    CONSTRAINT uq_expense_receipt UNIQUE (receipt_id),
    CONSTRAINT fk_expense_campaign FOREIGN KEY (campaign_id) REFERENCES campaign (campaign_id),
    CONSTRAINT fk_expense_recorder FOREIGN KEY (recorded_by) REFERENCES account (account_id),
    CONSTRAINT fk_expense_receipt FOREIGN KEY (receipt_id) REFERENCES support_receipt (receipt_id)
);

-- 14. FinancialReport
CREATE TABLE financial_report (
    report_id          VARCHAR(32)    NOT NULL,
    campaign_scope     VARCHAR(255)   NOT NULL,
    from_date          DATETIME       NOT NULL,
    to_date            DATETIME       NOT NULL,
    total_income       DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_expense      DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    balance_difference DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    created_at         DATETIME       NOT NULL,
    created_by         VARCHAR(32)    NOT NULL,
    PRIMARY KEY (report_id),
    CONSTRAINT fk_report_creator FOREIGN KEY (created_by) REFERENCES account (account_id)
);

-- 15. FinancialReportDonation (bảng trung gian N-N)
CREATE TABLE financial_report_donation (
    report_id   VARCHAR(32) NOT NULL,
    donation_id VARCHAR(32) NOT NULL,
    PRIMARY KEY (report_id, donation_id),
    CONSTRAINT fk_frd_report FOREIGN KEY (report_id) REFERENCES financial_report (report_id),
    CONSTRAINT fk_frd_donation FOREIGN KEY (donation_id) REFERENCES donation (donation_id)
);

-- 16. FinancialReportExpense (bảng trung gian N-N)
CREATE TABLE financial_report_expense (
    report_id  VARCHAR(32) NOT NULL,
    expense_id VARCHAR(32) NOT NULL,
    PRIMARY KEY (report_id, expense_id),
    CONSTRAINT fk_fre_report FOREIGN KEY (report_id) REFERENCES financial_report (report_id),
    CONSTRAINT fk_fre_expense FOREIGN KEY (expense_id) REFERENCES expense (expense_id)
);

-- Các chỉ mục bổ sung tối ưu hiệu năng truy vấn (khớp Database design Bảng 2)
CREATE INDEX idx_campaign_status ON campaign (status, category);
CREATE INDEX idx_donation_campaign ON donation (campaign_id, confirmed);
CREATE INDEX idx_donation_donor ON donation (donor_account_id, donated_at);
CREATE INDEX idx_vreg_status ON volunteer_registration (review_status, campaign_id);
CREATE INDEX idx_sreq_status ON support_request (review_status, campaign_id);
CREATE INDEX idx_noti_recipient ON notification (recipient_account_id, created_at);
CREATE INDEX idx_noti_status ON notification (delivery_status, created_at);
