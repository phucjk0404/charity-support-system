# Checklist Triển Khai 20 Use Cases Chuẩn Tài Liệu OOAD (AS01–AS03)

Tài liệu này tổng hợp **nền tảng kiến trúc dùng chung đã hoàn thiện trên nhánh `main`** và **checklist chi tiết cho từng Use Case còn lại** đối chiếu trực tiếp từ:
- `Architecture Handbook` (6 cơ chế kiến trúc: Security, Persistence, Distribution, Consistency/ACID, Payment HMAC, Notification/Retry)
- `Identify Design Elements` & `Database Design` (16 bảng, 14 Entities, 5 DAOs, 14 Controllers, 23 Forms)
- `Supplementary Specification` (bảo mật, hiệu năng, timeout 30p, khóa 15p sau 5 lần sai, mã hóa BCrypt/HMAC)
- `Use Case Design` (20 Use Cases chuẩn `2.1`–`2.20`)

---

## 1. Nền tảng dùng chung ĐÃ CÓ SẴN trên nhánh `main` (KHÔNG viết lại)

Các thành viên khi kéo `main` mới nhất sẽ có sẵn toàn bộ các cơ chế lõi sau:

1. **Bảo mật, Phiên đăng nhập & Chuẩn lỗi 401/403 (`SecurityConfig`, `SecurityFilter`, `SignInController`, `AuthSecurityService`, `security.AuditLogger`)**:
   - Xác thực JWT chữ ký HS256 (tối đa 24h) + kiểm tra trạng thái tài khoản (`Account.status != LOCKED` và `lockedUntil <= now`).
   - Kiểm tra phiên `SignInSession` trong CSDL: `active == true`, chưa vượt `expiresAt`, và **idle timeout 30 phút** (`lastAccessedAt + 30m > now`); tự động làm mới `lastAccessedAt` sau mỗi request hợp lệ.
   - Phân tách chuẩn **HTTP `401 Unauthorized`** (thiếu/hết hạn/hủy JWT) và **HTTP `403 Forbidden`** (đã đăng nhập nhưng sai vai trò RBAC) trong `SecurityConfig` + `application.GlobalExceptionHandler`.
   - `POST /api/auth/signout` (`@PreAuthorize("isAuthenticated()")`) hủy `SignInSession` (`active = false`) và ghi `AuditLogger` (`SIGN_OUT`).
   - Chặn brute-force: sai mật khẩu **5 lần liên tiếp** tự khóa tài khoản **15 phút** và **tự động reset bộ đếm về 0 khi hết hạn khóa** (AS01 Mục 7.3.1); kiểm tra mật khẩu mạnh **≥ 8 ký tự gồm chữ và số** qua `AuthSecurityService.isStrongPassword(...)` (AS01 Mục 7.1.7); bắt buộc **OTP 2FA** cho `ADMIN` và `ACCOUNTANT` (demo OTP: `123456`).
2. **Kiến trúc Thực thi 8 luồng & Phân tán 2 tiến trình (`RuntimeConcurrencyConfig`, `application-api.yml`, `application-worker.yml`, `utilities.RetryJob`)**:
   - Cấu hình sẵn đủ **8 luồng thực thi** theo `Describe the Run-time Architecture` Mục 3.2: Tomcat `RequestWorkerThread` (`max=200`), `donationExecutor`, `paymentExecutor`, `reviewVolunteerExecutor`, `reviewSupportExecutor`, `aggregationExecutor`, luồng đơn tuần tự `notificationWorkerExecutor` (`pool=1`) và luồng định kỳ đơn `retryJobScheduler` (`pool=1`).
   - Cấu hình sẵn **HikariCP connection pool** (`min=5`, `max=30`, `connection-timeout=5s`, `query.timeout=5s`) và giới hạn upload tệp minh chứng (`5 MB`) + `utilities.FileValidationHelper` (chỉ nhận ảnh JPG/PNG/WEBP hoặc PDF, chặn path traversal).
   - Hỗ trợ chạy gộp khi dev local (mặc định `app.runtime.mode=all`) và chạy tách **2 tiến trình độc lập** (`dev,api` = `ApplicationServerProcess` và `dev,worker` = `NotificationWorkerProcess` không mở cổng HTTP).
   - `PaymentSystem.verifyCallbackSignature(transactionId, amount, signature)` kiểm tra chữ ký **HMAC-SHA256** theo so sánh hằng thời gian (`MessageDigest.isEqual`) trên chuỗi chuẩn `transactionId|amount.stripTrailingZeros().toPlainString()`, từ chối `400 Bad Request` nếu sai chữ ký.
   - `utilities.RetryJob` chạy trên luồng đơn `RetryJob (1)` với giãn cách lũy tiến (exponential backoff) và ghi `AuditLogger` cho cả `Notification` và `PaymentTransaction` trạng thái `PENDING_RETRY`.
3. **Thông báo bất đồng bộ (`NotificationQueue`, `NotificationWorker`, `NotificationSystem`, `NotifyReviewResultController`)**:
   - Tuân thủ nghiêm ngặt 19 quan hệ phụ thuộc 1 chiều: tất cả gọi qua `UserDB` (không gọi trực tiếp `NotificationRepository`).
   - Mảng 5 (UC 2.14) có thể gọi thẳng `notifyReviewResultController.notifySupportReviewResult(...)` hoặc `notificationQueue.enqueueReviewResult(...)` — toàn bộ luồng lưu bền vững, gửi email SMTP/Mailpit bất đồng bộ sau commit và fallback `PENDING_RETRY` đã chạy sẵn.
4. **Cầu nối JWT thật & Idempotency-Key trên Frontend (`SignInForm`, `AppStoreContext`, `auth.api.ts`, `restHttpsClient.ts`)**:
   - Đăng nhập tại `/auth/signin` gọi `POST /api/auth/signin` lấy **JWT thật**, lưu `localStorage.charity_jwt_token` và gắn tự động vào header `Authorization: Bearer <token>`.
   - Khi Backend trả `401 Unauthorized` (quá 30 phút không hoạt động hoặc phiên bị hủy), `restHttpsClient.ts` phát sự kiện `charity:session-expired` giúp `AppStoreContext` tự động đăng xuất UI và thông báo người dùng.
   - `restHttpsClient.postIdempotent(...)` & `generateIdempotencyKey()` sẵn sàng cho Mảng 3 gắn header `Idempotency-Key` chống gửi trùng form quyên góp.

### Danh sách file lõi đóng băng (KHÔNG sửa trực tiếp trên nhánh feature)
- **Backend**: `pom.xml` *(giữ nguyên Java 21 / Spring Boot 3.3.5)*, `application.yml`, `SecurityConfig.java`, `V1__init_schema.sql`, `V2__seed_data.sql`, các Entity trong `domain/**`.
- **Frontend**: `package.json`, `App.tsx`, `Layout.tsx`, `types/domain.ts`.
- Nếu cần thêm cột/bảng mới: tạo migration mới `V3__mo_ta_ngan.sql` và báo nhóm trước khi merge.

---

## 2. Tổng quan tiến độ 20 Use Cases

| Trạng thái | Danh sách UC | Nhánh |
| :--- | :--- | :--- |
| **Đã hoàn thiện & merge `main`** *(5 UC)* | `2.7`, `2.8`, `2.9`, `2.15`, `2.19` | `main` |
| **Đã hoàn thiện trên nhánh feature (chờ PR merge `main`)** *(15 UC)* | `2.1`, `2.2`, `2.3` (`feat/auth`) • `2.4`, `2.16` (`feat/campaign`) • `2.13` (`feat/user-management`) • `2.5`, `2.6`, `2.18` (`feat/donation`) • `2.10`, `2.11`, `2.12`, `2.14` (`feat/support`) • `2.17`, `2.20` (`feat/finance`) | `feat/auth`, `feat/campaign`, `feat/user-management`, `feat/donation`, `feat/support`, `feat/finance` |
| **Cần hoàn thiện tiếp** *(0 UC)* | Toàn bộ 20/20 Use Cases đã triển khai đầy đủ Backend + Frontend + Integration Test (chờ mở PR & Squash Merge vào `main`) | — |

---

## 3. Checklist chi tiết cho các Use Cases đã triển khai theo mảng

### Mảng 1 — Xác thực & Bảo mật (`feat/auth`: UC 2.1, 2.2, 2.3) — ĐÃ HOÀN THIỆN (`18/18` tests PASS)
- [x] **UC 2.1 (Đăng nhập)**: Backend & `SignInForm` hoàn thiện JWT thật, OTP 2FA 2 bước (`POST /api/auth/verify-otp`), timeout 30p, khóa 15p sau 5 lần sai, signout.
- [x] **UC 2.2 (Đăng ký tài khoản)**:
  - Backend (`SignUpController`): kiểm tra mật khẩu tối thiểu **8 ký tự gồm cả chữ và số**; chặn trùng `username` & `email` (`409 Conflict`); chặn tự đăng ký vai trò `ADMIN`/`ACCOUNTANT`; tự tạo hồ sơ `Volunteer` hoặc `Beneficiary` tương ứng.
  - Frontend (`SignUpForm.tsx`): nối `authApi.signUp(...)`, hiển thị lỗi cụ thể từ server, giữ fallback Demo khi Backend tắt.
- [x] **UC 2.3 (Quên mật khẩu)**:
  - Backend (`SignInController`): hoàn thiện `POST /api/auth/forgot-password/verify` và `POST /api/auth/forgot-password/reset` (xác minh tài khoản/email, cấp recovery token hạn 10 phút, băm mật khẩu mới bằng BCrypt, reset `failedLoginAttempts = 0`, hủy các `SignInSession` cũ, ghi `AuditLogger`).
  - Frontend (`ForgotPasswordForm.tsx` + `auth.api.ts`): nối luồng 2 bước thật khớp AS03 `Use Case Design`.
- [x] **Test**: `AuthUseCasesIntegrationTest` kiểm thử trọn luồng UC 2.1–2.3.

### Mảng 2 — Quản lý người dùng (`feat/user-management`: UC 2.13) — ĐÃ HOÀN THIỆN (`19/19` tests PASS)
*(UC 2.4 & UC 2.16 đã hoàn thiện trên `feat/campaign` với 10/10 integration tests)*
- [x] **UC 2.13 (Quản lý người dùng)**:
  - Backend (`UserManagementController` + `UserDB`): `GET /api/admin/users?keyword=&role=&status=`, `GET /api/admin/users/{accountId}` (kèm hồ sơ `Volunteer`/`Beneficiary`), `PUT /api/admin/users/{accountId}` (chống trùng email `409`, kiểm tra khóa lạc quan `@Version` `409`, ghi `AuditLogger`), `POST /api/admin/users/{accountId}/toggle-lock` (bắt buộc lý do, chặn tự khóa, thu hồi toàn bộ `SignInSession`).
  - Frontend (`api/admin.api.ts`, `UserManagementForm.tsx`, `UserEditForm.tsx`): nối API thật (dual-mode fallback khi offline) + modal xem chi tiết hồ sơ.
- [x] **Test**: `UserManagementIntegrationTest` (RBAC 403, tìm kiếm/lọc, trùng email `409`, `@Version` `409`, khóa vô hiệu hóa JWT ngay lập tức `401`).

### Mảng 3 — Quyên góp & Thanh toán trực tuyến (`feat/donation`: UC 2.5, 2.6, 2.18) — ĐÃ HOÀN THIỆN (`17/17` tests PASS)
*(Nền tảng HMAC-SHA256 trong `PaymentSystem` và `RetryJob` cho `PENDING_RETRY` đã có sẵn trên `main`)*
- [x] **UC 2.5 (Thực hiện quyên góp)**:
  - Backend (`DonationController`): bổ sung `GET /api/donations/campaigns/open`, `POST /api/donations` hỗ trợ `Idempotency-Key`, trả về `donationId`, `transactionId`, `qrPayload`, `campaignName`.
  - Frontend (`api/donation.api.ts`, `DonationForm.tsx`): nối API thật tạo phiên quyên góp kèm `Idempotency-Key`.
- [x] **UC 2.18 (Thanh toán trực tuyến)**:
  - Backend (`DonationController` + `PaymentSystem`): giữ chặt xác thực HMAC-SHA256 trên `POST /api/payments/webhook/callback`, bổ sung `POST /api/payments/demo-gateway/simulate` (ký HMAC phía server cho môi trường dev/demo) & `GET /api/donations/by-transaction/{transactionId}`, đảm bảo Idempotency và `@Version` ACID.
  - Frontend (`DonationPaymentForm.tsx`, `PaymentQrCode.tsx`): hiển thị QR từ `qrPayload` backend trả về, gọi đối soát mô phỏng đủ 3 trạng thái `SUCCESS` / `FAILED` / `PENDING_RETRY`.
- [x] **UC 2.6 (Xem lịch sử quyên góp)**:
  - Backend (`DonationController`): trả `DonationDetailDTO` kèm `campaignName`, `paymentStatus`, `transactionId`; bổ sung `GET /api/donations/{donationId}` kiểm tra chủ sở hữu hoặc `ADMIN`/`ACCOUNTANT` (`403`).
  - Frontend (`DonationHistoryForm.tsx`, `DonationDetailForm.tsx`): nối API thật cho danh sách (mặc định đã xác nhận, hỗ trợ lọc chờ đối soát) & chi tiết chứng từ.
- [x] **Test**: `DonationAndPaymentIntegrationTest`.

### Mảng 5 — Người thụ hưởng & Duyệt hồ sơ hỗ trợ (`feat/support`: UC 2.10, 2.11, 2.12, 2.14) — ĐÃ HOÀN THIỆN (`17/17` tests PASS)
*(UC 2.17 & UC 2.20 đã hoàn thiện trên `feat/finance` với 9/9 integration tests)*
- [x] **UC 2.10 (Đăng ký nhận hỗ trợ)**:
  - Backend (`RegisterSupportController` + `SupportDB`): bổ sung `GET /api/support/campaigns/open`, chặn nộp trùng hồ sơ `PENDING`/`APPROVED` (`409`), kiểm tra tệp minh chứng và mức đề nghị, đồng bộ hồ sơ `Beneficiary`, ghi `AuditLogger`.
  - Frontend (`api/support.api.ts`, `SupportRequestForm.tsx`): tải chiến dịch mở hỗ trợ từ API thật và nộp hồ sơ.
- [x] **UC 2.11 (Xem danh sách đăng ký nhận hỗ trợ)**:
  - Backend (`ListSupportRequestsController`): trả DTO kèm `campaignName`, `reviewStatus`, `requestedAmount`, `rejectionReason`; bổ sung `GET /api/support/requests/{requestId}` kiểm tra quyền chủ hồ sơ/`ADMIN`.
  - Frontend (`SupportRequestListForm.tsx`): nối API thật + modal chi tiết hồ sơ và lý do từ chối.
- [x] **UC 2.12 (Xem lịch sử nhận hỗ trợ)**:
  - Backend (`SupportHistoryController`): trả danh sách `SupportReceipt` đã duyệt kèm `campaignName`, `supportAmount`, `receivedAt`, `supportNote`; bổ sung `GET /api/support/history/{receiptId}` kiểm tra quyền sở hữu.
  - Frontend (`SupportHistoryForm.tsx`): nối API thật + modal chi tiết chứng từ giải ngân.
- [x] **UC 2.14 (Duyệt hồ sơ người thụ hưởng)**:
  - Backend (`ReviewSupportController`): bổ sung `GET /api/admin/support-requests?status=` và `GET /api/admin/support-requests/{requestId}` trả DTO kèm hồ sơ `Beneficiary` + `campaignName`; `POST /api/admin/support-requests/{requestId}/review` kiểm tra `@Version` (`409`), ngân sách chiến dịch (`400`), bắt buộc lý do khi từ chối (`400`), tạo `SupportReceipt` trong cùng `@Transactional`, ghi `AuditLogger` và kích hoạt thông báo bất đồng bộ UC 2.19.
  - Frontend (`SupportReviewForm.tsx`): nối API thật lọc theo trạng thái, duyệt/từ chối có lý do.
- [x] **Test**: `SupportWorkflowIntegrationTest`.

---

## 4. Cổng kiểm tra bắt buộc trước khi tạo Pull Request vào `main`

Chạy đủ 3 lệnh sau trên máy cá nhân trước khi `git push`:

```powershell
# 1. Kiểm tra Backend (bắt buộc JDK 21)
cd backend
mvn -B clean test

# 2. Kiểm tra Frontend (0 lỗi TypeScript & Vite build sạch)
cd ../frontend
npm run build

# 3. Kiểm tra không sửa nhầm file lõi hoặc file của mảng khác
cd ..
git status -sb
```

**Lưu ý quy chuẩn UI (`docs/DESIGN_SYSTEM.md`)**:
- Dùng `lucide-react` cho mọi icon (**không dùng emoji**).
- Dùng `tabular-nums` cho mọi số tiền VND, số lượng và bảng thống kê.
- Dùng `<StatusBadge status={...} />` cho mọi trạng thái.
