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
| **Đã hoàn thiện trên nhánh feature (chờ merge)** *(4 UC)* | `2.4`, `2.16` (`feat/campaign`) • `2.17`, `2.20` (`feat/finance`) | `feat/campaign`, `feat/finance` |
| **Cần hoàn thiện tiếp** *(11 UC)* | Mảng 1: `2.1` (FE/BE hoàn chỉnh 1 phần), `2.2`, `2.3` • Mảng 2: `2.13` • Mảng 3: `2.5`, `2.6`, `2.18` • Mảng 5: `2.10`, `2.11`, `2.12`, `2.14` | Nhánh riêng từng mảng |

---

## 3. Checklist chi tiết cho 11 Use Cases còn lại

### Mảng 1 — Xác thực & Bảo mật (`feat/auth`: UC 2.1, 2.2, 2.3)
- [ ] **UC 2.1 (Đăng nhập)**: Backend & `SignInForm` đã có JWT thật, OTP 2FA, timeout 30p, khóa 15p sau 5 lần sai, signout. Chỉ cần bổ sung kiểm thử trường hợp tự khóa sau 5 lần sai và giữ ổn định luồng hiện có.
- [ ] **UC 2.2 (Đăng ký tài khoản)**:
  - Backend (`SignUpController`): kiểm tra mật khẩu tối thiểu **8 ký tự gồm cả chữ và số**; chặn trùng `username` & `email` (`409 Conflict`); chặn tự đăng ký vai trò `ADMIN`/`ACCOUNTANT`; tự tạo hồ sơ `Volunteer` hoặc `Beneficiary` tương ứng khi chọn vai trò đó.
  - Frontend (`SignUpForm.tsx`): nối `authApi.signUp(...)`, hiển thị lỗi cụ thể từ server (trùng username/email, mật khẩu yếu), giữ fallback Demo khi Backend tắt.
- [ ] **UC 2.3 (Quên mật khẩu)**:
  - Backend (`SignInController`): bổ sung `POST /api/auth/forgot-password` (xác minh tài khoản/email tồn tại & không bị khóa, sinh mã OTP/token có hạn 10 phút, gửi qua `NotificationSystem` / Mailpit) và `POST /api/auth/reset-password` (kiểm tra mã hợp lệ + chưa hết hạn, băm mật khẩu mới bằng BCrypt, reset `failedLoginAttempts = 0`, hủy các `SignInSession` cũ).
  - Frontend (`ForgotPasswordForm.tsx` + `auth.api.ts`): nối luồng 2 bước (nhập email/username nhận mã -> nhập mã + mật khẩu mới).
- [ ] **Test**: Viết `AuthIntegrationTest` (đăng ký, trùng email, khóa sau 5 lần sai, quên mật khẩu + đặt lại mật khẩu thành công và đăng nhập bằng mật khẩu mới).

### Mảng 2 — Quản lý người dùng (`feat/campaign`: còn UC 2.13)
*(UC 2.4 & UC 2.16 đã hoàn thiện trên `feat/campaign` với 10/10 integration tests)*
- [ ] **UC 2.13 (Quản lý người dùng)**:
  - Backend (`UserManagementController` + Service/DTO):
    - `GET /api/admin/users?keyword=&role=&status=`: tìm kiếm theo `username`/`fullName`/`email` và lọc theo `role` (`DONOR`, `VOLUNTEER`, `BENEFICIARY`, `ADMIN`, `ACCOUNTANT`) và `status` (`ACTIVE`, `LOCKED`).
    - `GET /api/admin/users/{accountId}`: xem chi tiết hồ sơ tài khoản (kèm thông tin `Volunteer`/`Beneficiary` nếu có).
    - `PUT /api/admin/users/{accountId}`: cập nhật `fullName`, `email`, `phoneNumber`, `role` — kiểm tra **không trùng email** với tài khoản khác, kiểm tra **`version` (Optimistic Locking `@Version`)** chống ghi đè đồng thời, ghi `AuditLogger`.
    - `POST /api/admin/users/{accountId}/toggle-lock`: khi khóa tài khoản (`LOCKED`) **bắt buộc có lý do**, không cho Admin tự khóa chính mình, vô hiệu hóa các `SignInSession` đang hoạt động của tài khoản bị khóa.
  - Frontend (`api/admin.api.ts`, `UserManagementForm.tsx`, `UserEditForm.tsx`): nối danh sách/lọc/chi tiết/cập nhật/khóa-mở khóa vào API thật (dual-mode fallback khi offline).
- [ ] **Test**: Bổ sung test UC 2.13 (tìm kiếm/lọc, lỗi trùng email, xung đột `@Version` trả `409 Conflict`, khóa/mở khóa và kiểm tra JWT bị từ chối ngay khi tài khoản bị khóa).

### Mảng 3 — Quyên góp & Thanh toán trực tuyến (`feat/donation`: UC 2.5, 2.6, 2.18)
*(Nền tảng HMAC-SHA256 trong `PaymentSystem` và `RetryJob` cho `PENDING_RETRY` đã có sẵn trên `main`)*
- [ ] **UC 2.5 (Thực hiện quyên góp)**:
  - Backend (`DonationController`): bổ sung `GET /api/donations/campaigns/open` (hoặc tái dùng `/api/campaigns?status=OPEN`) chỉ trả chiến dịch `OPEN` và `acceptingDonations == true`; kiểm tra `amount > 0` nếu có nhập số tiền dự kiến; trả về `donationId`, `transactionId`, `qrPayload`, và *trong profile dev/h2* trả thêm `demoSignature` hoặc endpoint giả lập cổng thanh toán để Frontend test luồng callback có chữ ký HMAC-SHA256 hợp lệ.
  - Frontend (`api/donation.api.ts`, `DonationForm.tsx`): nối API thật tạo phiên quyên góp.
- [ ] **UC 2.18 (Thanh toán trực tuyến)**:
  - Backend (`DonationController` + `PaymentSystem`): giữ chặt xác thực HMAC-SHA256, xử lý đủ 3 trạng thái phản hồi (`SUCCESS`, `FAILED`, `PENDING_RETRY`), đảm bảo **Idempotency** (callback lặp lại cho giao dịch `SUCCESS` không cộng trùng `Campaign.collectedAmount`), bảo vệ cập nhật `collectedAmount` bằng **khóa lạc quan `@Version`** trong cùng giao dịch `@Transactional` (ACID).
  - Frontend (`DonationPaymentForm.tsx`, `PaymentQrCode.tsx`): hiển thị QR từ `qrPayload` backend trả về, gọi callback với chữ ký hợp lệ khi mô phỏng kết quả thanh toán, hiển thị rõ trạng thái `SUCCESS` / `FAILED` / `PENDING_RETRY`.
- [ ] **UC 2.6 (Xem lịch sử quyên góp)**:
  - Backend (`DonationController`): trả DTO kèm `campaignName`, `paymentStatus`, `transactionId`; bổ sung `GET /api/donations/{donationId}` (kiểm tra đúng chủ sở hữu `donorAccountId == auth.getName()` hoặc `ADMIN`/`ACCOUNTANT`).
  - Frontend (`DonationHistoryForm.tsx`, `DonationDetailForm.tsx`): nối API thật cho danh sách & chi tiết biên lai quyên góp.
- [ ] **Test**: Viết `DonationAndPaymentIntegrationTest` (khởi tạo QR, webhook sai chữ ký `400`, webhook đúng chữ ký cộng `collectedAmount`, gọi lại webhook lần 2 đảm bảo idempotent không cộng đôi, `PENDING_RETRY` không cộng tiền, quyền xem chi tiết chỉ cho chủ khoản quyên góp).

### Mảng 5 — Người thụ hưởng & Duyệt hồ sơ hỗ trợ (`feat/support-finance`: UC 2.10, 2.11, 2.12, 2.14)
*(UC 2.17 & UC 2.20 đã hoàn thiện trên `feat/finance` với 9/9 integration tests)*
- [ ] **UC 2.10 (Đăng ký nhận hỗ trợ)**:
  - Backend (`RegisterSupportController` + `SupportDB`):
    - `GET /api/support/campaigns/open`: liệt kê chiến dịch `OPEN` và `acceptingSupportRequests == true`.
    - `POST /api/support/requests`: kiểm tra chiến dịch đang mở nhận hỗ trợ, **chặn nộp trùng** hồ sơ `PENDING`/`APPROVED` cùng chiến dịch, kiểm tra `requestedAmount > 0` và `circumstanceDetail` không trống, kiểm tra/đồng bộ hồ sơ `Beneficiary`.
  - Frontend (`api/support.api.ts`, `SupportRequestForm.tsx`): tải danh sách chiến dịch mở hỗ trợ từ API thật và gửi hồ sơ.
- [ ] **UC 2.11 (Xem danh sách đăng ký nhận hỗ trợ)**:
  - Backend (`ListSupportRequestsController`): trả DTO kèm `campaignName`, `status`, `requestedAmount`, `rejectionReason`; bổ sung `GET /api/support/requests/{requestId}` (kiểm tra quyền chủ hồ sơ hoặc `ADMIN`).
  - Frontend (`SupportRequestListForm.tsx`): nối API thật + modal/panel xem chi tiết hồ sơ và lý do từ chối (nếu có).
- [ ] **UC 2.12 (Xem lịch sử nhận hỗ trợ)**:
  - Backend (`SupportHistoryController`): trả danh sách chứng từ `SupportReceipt` kèm `campaignName`, `receivedAmount`, `receivedAt`, `deliveryNote`; bổ sung `GET /api/support/history/{receiptId}` kiểm tra quyền sở hữu.
  - Frontend (`SupportHistoryForm.tsx`): nối API thật + xem chi tiết chứng từ nhận hỗ trợ.
- [ ] **UC 2.14 (Duyệt hồ sơ người thụ hưởng)**:
  - Backend (`ReviewSupportController`):
    - `GET /api/admin/support-requests?status=`: hỗ trợ lọc theo trạng thái (`PENDING`/`APPROVED`/`REJECTED`/`ALL`), trả DTO kèm thông tin `Beneficiary` (họ tên, địa chỉ, hoàn cảnh) và `campaignName`.
    - `GET /api/admin/support-requests/{requestId}`: xem chi tiết hồ sơ để thẩm định.
    - `POST /api/admin/support-requests/{requestId}/review`: chỉ duyệt hồ sơ đang `PENDING`; khi `REJECTED` **bắt buộc có `rejectionReason`**; khi `APPROVED` kiểm tra hạn mức/ngân sách, tạo `SupportReceipt` trong cùng `@Transactional` (bảo vệ bằng `@Version`), ghi `AuditLogger` và gọi **`notificationQueue.enqueueReviewResult(...)`** (UC 2.19).
  - Frontend (`SupportReviewForm.tsx` — *tên lớp biên `ReviewSupportForm` trong Use Case Design*): nối API thật lọc trạng thái, xem chi tiết, duyệt/từ chối có lý do.
- [ ] **Test**: Viết `SupportWorkflowIntegrationTest` (chặn nộp trùng, lọc danh sách, duyệt tạo `SupportReceipt` + sinh `Notification` UC 2.19, từ chối thiếu lý do trả `400`, duyệt lại hồ sơ đã xử lý bị chặn).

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
