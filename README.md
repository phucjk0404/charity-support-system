# Hệ Thống Hỗ Trợ Hoạt Động Từ Thiện (OOAD — Nhóm 5)

Ứng dụng web kết nối **Nhà hảo tâm**, **Tình nguyện viên**, **Người thụ hưởng**, **Quản trị viên** và **Nhân viên kế toán**, thiết kế bám sát bộ tài liệu `Assignment 03` (**Java Spring Boot 3 + MySQL 8 + Flyway + Spring Security JWT + React/Vite/TailwindCSS**).

---

## 1. Cách chạy Full-stack (Vừa code vừa xem — Live Reload)

### Bước 1 — Bật Hạ tầng (MySQL 8 + Mailpit xem Email + Adminer)
```powershell
cd c:\OOAD\charity-support-system
docker compose up -d
```
- **MySQL 8**: `localhost:3306` (`charity_db` / `charity_user` / `charity_password`)
- **Mailpit (xem email thông báo UC 2.19)**: http://localhost:8025
- **Adminer (xem bảng CSDL trên web)**: http://localhost:8081

*(Nếu máy không cài Docker, bỏ qua Bước 1 và chạy Backend bằng profile `h2` ở Bước 2!)*

### Bước 2 — Chạy Backend Spring Boot (Terminal 1)
```powershell
cd c:\OOAD\charity-support-system\backend
# Chạy với MySQL Docker (mặc định):
mvn spring-boot:run

# Hoặc chạy ngay bằng H2 in-memory (không cần cài MySQL/Docker):
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```
- **Swagger UI test API trực tiếp**: http://localhost:8080/swagger-ui.html
- **H2 Console** *(khi chạy profile `h2`)*: http://localhost:8080/h2-console
- **5 tài khoản mẫu đã tạo sẵn** (mật khẩu chung: `MatKhau123`, OTP cho Admin/Kế toán: `123456`):
  - `nhahaotam` (`DONOR`), `tinhnguyenvien` (`VOLUNTEER`), `nguoithuhuong` (`BENEFICIARY`), `admin` (`ADMIN`), `ketoan` (`ACCOUNTANT`).

### Bước 3 — Chạy Frontend React + Vite (Terminal 2)
```powershell
cd c:\OOAD\charity-support-system\frontend
npm install
npm run dev
```
- Mở trình duyệt tại: http://localhost:5173 (tự động proxy `/api/**` -> `http://localhost:8080`).

---

## 2. Ánh xạ 1-1 với Thiết kế OOAD (`Assignment 03`)

- **Database (Flyway)**: `backend/src/main/resources/db/migration/V1__init_schema.sql` (**16 bảng**) + `V2__seed_data.sql`.
- **14 Domain Entities (5 gói)**: `domain/{user, campaign, volunteeractivity, support, finance}`.
- **Persistence DAO**: `DB` (abstract) + `UserDB`, `CampaignDB`, `VolunteerActivityDB`, `SupportDB`, `FinanceDB`.
- **Security**: `AuthSecurityService` (BCrypt, JWT, TOTP OTP) + `SecurityFilter` + `@PreAuthorize` RBAC trên từng Controller.
- **External Subsystems**: `IPaymentSystem` -> `PaymentSystem` (HMAC-SHA256 + VietQR), `INotificationSystem` -> `NotificationSystem` + `NotificationQueue` + `NotificationWorker` (`@Async`) + `RetryJob` (`@Scheduled`).
- **14 Controllers (6 gói `application/*`)**: `SignUpController`, `SignInController`, `CampaignLookupController`, `DonationController`, `VolunteerController`, `RegisterSupportController`, `ListSupportRequestsController`, `SupportHistoryController`, `UserManagementController`, `CampaignController`, `ReviewSupportController`, `NotifyReviewResultController`, `FinancialReportController`, `IncomeExpenseAggregationController`.
- **23 Presentation Forms (`frontend/src/features/*`)**: Đủ 23 màn hình theo `Identify Design Elements.docx` + Design System [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).
