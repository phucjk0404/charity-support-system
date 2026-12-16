-- =====================================================================
-- V2__seed_data.sql
-- Dữ liệu mẫu khởi tạo cho 5 vai trò & 4 chiến dịch từ thiện
-- Mật khẩu mặc định của 5 tài khoản mẫu (sẽ được DataSeeder đồng bộ): MatKhau123
-- =====================================================================

INSERT INTO account (account_id, username, password_hash, role, status, full_name, email, phone_number, failed_login_attempts, version)
VALUES
    ('ACC-DONOR-01', 'nhahaotam',     '{INIT}', 'DONOR',       'ACTIVE', 'Trần Minh Quang',  'minhquang@gmail.com',          '0912345678', 0, 1),
    ('ACC-VOL-01',   'tinhnguyenvien','{INIT}', 'VOLUNTEER',   'ACTIVE', 'Lê Thu Hà',        'thuha.tnv@gmail.com',          '0987654321', 0, 1),
    ('ACC-BEN-01',   'nguoithuhuong', '{INIT}', 'BENEFICIARY', 'ACTIVE', 'Nguyễn Văn Hùng',  'vanhung.ht@gmail.com',         '0933221100', 0, 1),
    ('ACC-ADMIN-01', 'admin',         '{INIT}', 'ADMIN',       'ACTIVE', 'Nguyễn Xuân Lộc',  'admin@ketnoiyeuthuong.vn',     '0901112233', 0, 1),
    ('ACC-ACC-01',   'ketoan',        '{INIT}', 'ACCOUNTANT',  'ACTIVE', 'Phạm Thị Mai Anh', 'ketoan@ketnoiyeuthuong.vn',    '0904445566', 0, 1);

INSERT INTO volunteer (volunteer_id, skills, availability)
VALUES ('ACC-VOL-01', 'Sơ cứu y tế, Điều phối hậu cần, Truyền thông', 'Thứ 7, Chủ nhật & Buổi tối');

INSERT INTO beneficiary (beneficiary_id, address, circumstance_summary)
VALUES ('ACC-BEN-01', 'Xã Mường Tè, Huyện Mường Tè, Tỉnh Lai Châu', 'Hộ cận nghèo chịu ảnh hưởng sạt lở đất mùa mưa lũ, có 2 con nhỏ đang đi học.');

INSERT INTO campaign (
    campaign_id, campaign_name, category, description, location, target_beneficiary_group,
    target_amount, collected_amount, start_date, end_date, status,
    accepting_donations, max_volunteers, approved_volunteers, accepting_volunteers, accepting_support_requests, version
)
VALUES
    (
        'CMP-2026-01',
        'Áo Ấm Cho Em — Vùng Cao Tây Bắc 2026',
        'Giáo dục & Trẻ em',
        'Trao tặng 1.500 áo khoác ấm, ủng đi mưa và bộ đồ dùng học tập cho học sinh tiểu học tại 6 điểm trường vùng sâu tỉnh Lai Châu và Điện Biên.',
        'Lai Châu & Điện Biên',
        'Trẻ em và học sinh tiểu học vùng cao',
        300000000.00, 218500000.00, '2026-10-01 00:00:00', '2026-12-31 23:59:59', 'OPEN',
        TRUE, 40, 28, TRUE, TRUE, 1
    ),
    (
        'CMP-2026-02',
        'Cứu Trợ Khẩn Cấp Đồng Bào Miền Trung Sau Bão Lũ',
        'Cứu trợ thiên tai',
        'Hỗ trợ nhu yếu phẩm, nước sạch, thuốc thiết yếu và kinh phí sửa chữa nhà cửa cho các hộ dân chịu thiệt hại tại Quảng Bình và Quảng Trị.',
        'Quảng Bình & Quảng Trị',
        'Hộ dân vùng ngập lụt, sạt lở',
        500000000.00, 432000000.00, '2026-10-15 00:00:00', '2026-12-25 23:59:59', 'OPEN',
        TRUE, 60, 52, TRUE, TRUE, 1
    ),
    (
        'CMP-2026-03',
        'Nhịp Tim Yêu Thương — Phẫu Thuật Tim Bẩm Sinh',
        'Y tế & Sức khỏe',
        'Tài trợ 100% chi phí phẫu thuật tim bẩm sinh cho 12 em nhỏ có hoàn cảnh đặc biệt khó khăn tại Bệnh viện Nhi Trung ương.',
        'Hà Nội & Các tỉnh phía Bắc',
        'Bệnh nhi tim bẩm sinh hộ nghèo',
        600000000.00, 345000000.00, '2026-09-01 00:00:00', '2027-02-28 23:59:59', 'OPEN',
        TRUE, 20, 14, TRUE, TRUE, 1
    ),
    (
        'CMP-2026-04',
        'Nước Sạch Cho Bản Làng — Khoan Giếng Hà Giang',
        'Cơ sở hạ tầng',
        'Xây dựng 4 hệ thống lọc nước và bể chứa sinh hoạt phục vụ hơn 320 hộ dân vùng cao nguyên đá Đồng Văn.',
        'Đồng Văn, Hà Giang',
        'Cộng đồng dân tộc thiểu số thiếu nước sạch',
        250000000.00, 250000000.00, '2026-05-01 00:00:00', '2026-09-30 23:59:59', 'COMPLETED',
        FALSE, 25, 25, FALSE, FALSE, 1
    );

INSERT INTO payment_transaction (transaction_id, amount, payment_status, signature, created_at, updated_at)
VALUES
    ('TXN-VQR-8810101', 213500000.00, 'SUCCESS', 'demo-hmac-verified', '2026-10-12 08:30:00', '2026-10-12 08:30:04'),
    ('TXN-VQR-8810202', 432000000.00, 'SUCCESS', 'demo-hmac-verified', '2026-10-20 14:10:00', '2026-10-20 14:10:03'),
    ('TXN-VQR-8810303', 345000000.00, 'SUCCESS', 'demo-hmac-verified', '2026-10-25 10:45:00', '2026-10-25 10:45:02'),
    ('TXN-VQR-8810404', 250000000.00, 'SUCCESS', 'demo-hmac-verified', '2026-06-15 11:20:00', '2026-06-15 11:20:03'),
    ('TXN-VNP-9981201',   5000000.00, 'SUCCESS', 'demo-hmac-verified', '2026-11-18 09:15:00', '2026-11-18 09:15:03');

INSERT INTO donation (donation_id, campaign_id, donor_account_id, transaction_id, amount, message, donated_at, confirmed)
VALUES
    ('DON-20261012-01', 'CMP-2026-01', 'ACC-DONOR-01', 'TXN-VQR-8810101', 213500000.00, 'Đóng góp đợt 1 cùng doanh nghiệp đồng hành mua áo ấm cho học sinh Tây Bắc.', '2026-10-12 08:30:00', TRUE),
    ('DON-20261020-02', 'CMP-2026-02', 'ACC-DONOR-01', 'TXN-VQR-8810202', 432000000.00, 'Chung tay cứu trợ khẩn cấp đồng bào Quảng Bình và Quảng Trị sau bão lũ.', '2026-10-20 14:10:00', TRUE),
    ('DON-20261025-03', 'CMP-2026-03', 'ACC-DONOR-01', 'TXN-VQR-8810303', 345000000.00, 'Ủng hộ chi phí phẫu thuật tim bẩm sinh cho các em nhỏ.', '2026-10-25 10:45:00', TRUE),
    ('DON-20260615-04', 'CMP-2026-04', 'ACC-DONOR-01', 'TXN-VQR-8810404', 250000000.00, 'Tài trợ xây dựng hệ thống lọc nước sạch bản làng Đồng Văn.', '2026-06-15 11:20:00', TRUE),
    ('DON-20261101-01', 'CMP-2026-01', 'ACC-DONOR-01', 'TXN-VNP-9981201',   5000000.00, 'Chúc các em nhỏ vùng cao một mùa đông thật ấm áp!', '2026-11-18 09:15:00', TRUE);

INSERT INTO volunteer_registration (registration_id, campaign_id, volunteer_id, note, registered_at, review_status, version)
VALUES ('VREG-001', 'CMP-2026-01', 'ACC-VOL-01', 'Đã từng tham gia 3 chuyến thiện nguyện Tây Bắc.', '2026-12-02 10:20:00', 'PENDING', 1);

INSERT INTO support_request (request_id, campaign_id, beneficiary_id, circumstance_detail, evidence_document_url, requested_amount, review_status, submitted_at, version)
VALUES ('SREQ-001', 'CMP-2026-01', 'ACC-BEN-01', 'Gia đình có 2 cháu học tiểu học tại điểm trường Nậm Khao, đề nghị hỗ trợ áo ấm và sách vở.', 'xac-nhan-ho-can-ngheo-muong-te.pdf', 8000000.00, 'PENDING', '2026-12-03 16:10:00', 1);

INSERT INTO expense (expense_id, campaign_id, recorded_by, amount, purpose, recorded_at)
VALUES
    ('EXP-001', 'CMP-2026-01', 'ACC-ACC-01', 112000000.00, 'Mua 1.000 áo khoác phao 3 lớp và ủng giữ nhiệt trẻ em (HĐ VAT #00182)', '2026-11-20 11:00:00'),
    ('EXP-002', 'CMP-2026-02', 'ACC-ACC-01', 265000000.00, 'Cấp phát 500 suất nhu yếu phẩm và hỗ trợ sửa nhà đợt 1 tại Quảng Bình', '2026-11-18 09:45:00');
