# Hệ Thống Hỗ Trợ Hoạt Động Từ Thiện (OOAD — Nhóm 5)

Ứng dụng web kết nối **Nhà hảo tâm**, **Tình nguyện viên**, **Người thụ hưởng**, **Quản trị viên** và **Nhân viên kế toán**, hỗ trợ quản lý chiến dịch từ thiện, tiếp nhận quyên góp trực tuyến qua mã QR, điều phối tình nguyện viên, thẩm định hồ sơ hỗ trợ và minh bạch báo cáo tài chính.

> Mã nguồn được thiết kế ánh xạ **1-1** với bộ tài liệu `Assignment 03` (20 Use Cases, 23 Presentation Forms, 14 Controllers, 14 Domain Entities, 5 Persistence DAOs, 2 External Subsystems, 16 bảng CSDL).

---

## Mục Lục

1. [Công nghệ sử dụng & Yêu cầu môi trường](#1-công-nghệ-sử-dụng--yêu-cầu-môi-trường)
2. [Hướng dẫn chạy Project từ đầu (Live Reload — Vừa sửa vừa xem)](#2-hướng-dẫn-chạy-project-từ-đầu-live-reload--vừa-sửa-vừa-xem)
3. [Tài khoản mẫu (5 vai trò)](#3-tài-khoản-mẫu-5-vai-trò)
4. [Cấu trúc thư mục & Ánh xạ thiết kế OOAD](#4-cấu-trúc-thư-mục--ánh-xạ-thiết-kế-ooad)
5. [Phân chia 5 mảng việc độc lập cho 5 thành viên](#5-phân-chia-5-mảng-việc-độc-lập-cho-5-thành-viên)
6. [Danh sách REST API Endpoints hiện có](#6-danh-sách-rest-api-endpoints-hiện-có)
7. [Hướng dẫn nối Frontend với API Backend thật](#7-hướng-dẫn-nối-frontend-với-api-backend-thật)
8. [Quy trình Git & Quy tắc tránh Conflict](#8-quy-trình-git--quy-tắc-tránh-conflict)
9. [Quy chuẩn giao diện (Design System)](#9-quy-chuẩn-giao-diện-design-system)
10. [Xử lý lỗi thường gặp (Troubleshooting)](#10-xử-lý-lỗi-thường-gặp-troubleshooting)

---

## 1. Công nghệ sử dụng & Yêu cầu môi trường

### Tech Stack
| Tầng | Công nghệ |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6, TailwindCSS 3, React Router 6, Axios, Lucide Icons, Recharts |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Web, Spring Data JPA (Hibernate), Spring Security + JWT (JJWT), Spring Mail, Flyway, Lombok, Springdoc OpenAPI (Swagger UI) |
| **Database** | MySQL 8.0 (chạy qua Docker Compose) hoặc H2 in-memory (profile `h2` cho máy không cài Docker) |
| **Email Sandbox** | Mailpit (hộp thư ảo tại localhost để xem email thông báo UC 2.19 & UC 2.3) |

### Phần mềm cần cài trước trên máy từng thành viên
- **Git** (Git Bash / PowerShell)
- **JDK 21** (khuyên dùng Temurin / Oracle JDK 21)
- **Node.js 20+** (đi kèm `npm`)
- **IDE**:
  - Backend: **IntelliJ IDEA** *(khuyên dùng vì có sẵn Maven tích hợp, không cần cài Maven ngoài)* hoặc VS Code + *Extension Pack for Java* + *Spring Boot Extension Pack*.
  - Frontend: **VS Code** (khuyên cài *Tailwind CSS IntelliSense* và *ES7+ React snippets*).
- **Docker Desktop** *(tùy chọn — nếu máy yếu không cài Docker thì chạy Backend bằng profile `h2` ở Mục 2)*.

---

## 2. Hướng dẫn chạy Project từ đầu (Live Reload — Vừa sửa vừa xem)

### Bước 0: Clone code nhánh `main`
```powershell
git clone https://github.com/phucjk0404/charity-support-system.git
cd charity-support-system
```

### Bước 1: Bật Hạ tầng (MySQL 8 + Mailpit + Adminer)
```powershell
docker compose up -d
```
Sau khi chạy xong, bạn có ngay 3 dịch vụ:
- **MySQL 8**: `localhost:3306` (`DB: charity_db` | `User: charity_user` | `Pass: charity_password`)
- **Mailpit (xem Email gửi ra từ UC 2.19)**: http://localhost:8025
- **Adminer (xem bảng MySQL trên web)**: http://localhost:8081 *(Server: `mysql`, User: `charity_user`, Pass: `charity_password`, DB: `charity_db`)*

> Nếu **không dùng Docker**, bỏ qua Bước 1 và chạy Backend bằng profile `h2` ở Bước 2.

### Bước 2: Chạy Backend Spring Boot (VS Code / IntelliJ / CLI)

- **Cách A — Chạy trực tiếp trên VS Code (Khuyên dùng — chạy chung 1 cửa sổ cả FE & BE)**:
  1. Cài 2 Extension trong VS Code (`Ctrl + Shift + X`): **`Extension Pack for Java`** và **`Spring Boot Extension Pack`**, sau đó bấm `Ctrl + Shift + P` -> **`Reload Window`**.
  2. Mở thư mục `charity-support-system` bằng VS Code và đợi góc dưới hiện **`Java: Ready`**.
  3. Mở tab **Run and Debug (`Ctrl + Shift + D`)**, chọn 1 trong 2 cấu hình đã tạo sẵn trong `.vscode/launch.json` rồi bấm nút xanh ▶ (**F5**):
     - **`Run Backend (H2 — Không cần Docker)`**: Chạy ngay bằng H2 in-memory (đủ 16 bảng Flyway + dữ liệu mẫu, không cần cài MySQL/Docker, **không cần sửa `application.yml`**).
     - **`Run Backend (MySQL Docker — dev)`**: Chạy với MySQL 8 từ `docker compose up -d`.
  4. *(Cách nhanh khác)*: Mở file `backend/src/main/java/com/ooad/charity/CharityApplication.java` -> bấm chữ **`Run`** ngay phía trên hàm `main` (lưu ý mặc định sẽ dùng profile `dev`/MySQL).
  5. **Live Reload**: Nhờ `spring-boot-devtools`, mỗi khi sửa file `.java` và bấm `Ctrl + S`, VS Code tự compile lại và Spring Boot tự restart trong ~1–2 giây.
- **Cách B — Mở bằng IntelliJ IDEA**:
  1. Mở thư mục `charity-support-system/backend` trong IntelliJ IDEA (chọn *Load Maven Project*).
  2. Bật Live Reload: `Settings -> Build, Execution, Deployment -> Compiler ->` tick **Build project automatically**, sau đó vào `Advanced Settings ->` tick **Allow auto-make to start even if developed application is currently running**.
  3. Chạy class `com.ooad.charity.CharityApplication` *(nếu không dùng Docker: đặt Active profiles = `h2`)*.
- **Cách C — Chạy bằng dòng lệnh Git Bash / PowerShell (nếu máy đã cài Maven `mvn`)**:
  ```bash
  cd backend
  # Dùng MySQL Docker (mặc định):
  mvn spring-boot:run

  # Hoặc chạy ngay bằng H2 in-memory (không cần Docker/MySQL):
  mvn spring-boot:run -Dspring-boot.run.profiles=h2

  # (Tùy chọn demo kiến trúc phân tán 2 tiến trình theo AS03 Distribution & Run-time Architecture):
  # Terminal A — ApplicationServerProcess (charity-api):
  mvn spring-boot:run -Dspring-boot.run.profiles=dev,api
  # Terminal B — NotificationWorkerProcess (notification-worker, Singleton, không mở cổng HTTP):
  mvn spring-boot:run -Dspring-boot.run.profiles=dev,worker
  ```

Khi Backend lên thành công (`port 8080`):
- **Swagger UI test API trực tiếp**: http://localhost:8080/swagger-ui.html
  - Cách test API có bảo vệ JWT: Gọi `POST /api/auth/signin` -> copy `accessToken` -> bấm nút **Authorize** ở góc phải trên của Swagger -> dán token vào.
- **H2 Console** *(khi chạy profile `h2`)*: http://localhost:8080/h2-console *(JDBC URL: `jdbc:h2:mem:charity_db`, User: `sa`, Pass để trống)*.
- Flyway sẽ **tự động chạy `V1__init_schema.sql` (16 bảng) và `V2__seed_data.sql`** ngay khi khởi động!

### Bước 3: Chạy Frontend React + Vite (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
- Mở trình duyệt tại: **http://localhost:5173**
- **Instant HMR**: Mọi chỉnh sửa trong `frontend/src/**` tự động cập nhật trình duyệt trong <100ms khi bấm `Ctrl + S`.
- **Không lo lỗi CORS**: `frontend/vite.config.ts` đã cấu hình sẵn proxy mọi request `/api/**` sang `http://localhost:8080`.
- Trên cùng giao diện hiện có **thanh chuyển nhanh 5 vai trò (RBAC Demo)** để dễ bấm thử toàn bộ 23 màn hình.

---

## 3. Tài khoản mẫu (5 vai trò)

Khi Backend khởi động lần đầu, `DataSeeder` tự động băm mật khẩu **`MatKhau123`** bằng BCrypt cho cả 5 tài khoản:

| Vai trò (`role`) | Username | Mật khẩu | Mã OTP (2FA) | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **Nhà hảo tâm** (`DONOR`) | `nhahaotam` | `MatKhau123` | Không cần | Tra cứu CD, quyên góp QR, xem lịch sử |
| **Tình nguyện viên** (`VOLUNTEER`) | `tinhnguyenvien` | `MatKhau123` | Không cần | ĐK tình nguyện, theo dõi đơn, lịch sử tham gia |
| **Người thụ hưởng** (`BENEFICIARY`) | `nguoithuhuong` | `MatKhau123` | Không cần | Gửi hồ sơ hỗ trợ, theo dõi trạng thái, chứng từ |
| **Quản trị viên** (`ADMIN`) | `admin` | `MatKhau123` | `123456` | Quản lý user/CD, duyệt đơn TNV & hồ sơ hỗ trợ |
| **Nhân viên kế toán** (`ACCOUNTANT`) | `ketoan` | `MatKhau123` | `123456` | Tổng hợp thu–chi, lập & xuất CSV báo cáo |

---

## 4. Cấu trúc thư mục & Ánh xạ thiết kế OOAD

```text
charity-support-system/
├── docker-compose.yml                    # MySQL 8 + Mailpit + Adminer
├── docs/DESIGN_SYSTEM.md                 # Quy chuẩn màu, font, component dùng chung
├── docs/TEAM_ARCHITECTURE_PLAN.md        # Kế hoạch kiến trúc & phân công 5 mảng
├── docs/IMPLEMENTATION_CHECKLIST_20UC.md # Checklist chi tiết chuẩn OOAD cho từng UC còn lại
├── .editorconfig & .gitattributes        # Chuẩn UTF-8 & xuống dòng LF (tránh conflict Windows/macOS)
│
├── backend/src/main/
│   ├── resources/
│   │   ├── application.yml               # Cấu hình chung (Tomcat threads, HikariCP, Multipart 5MB, JWT, SMTP)
│   │   ├── application-dev.yml           # Profile MySQL Docker
│   │   ├── application-h2.yml            # Profile H2 in-memory (không cần Docker)
│   │   ├── application-api.yml           # Profile tách tiến trình ApplicationServerProcess (charity-api)
│   │   ├── application-worker.yml        # Profile tách tiến trình NotificationWorkerProcess (notification-worker)
│   │   └── db/migration/
│   │       ├── V1__init_schema.sql       # 16 bảng chuẩn hóa từ Database design.docx
│   │       └── V2__seed_data.sql         # Dữ liệu mẫu khởi tạo
│   └── java/com/ooad/charity/
│       ├── config/                       # SecurityConfig (401/403), RuntimeConcurrencyConfig (8 luồng), OpenApiConfig, DataSeeder
│       ├── common/                       # ApiResponse, BusinessException (và AuditLogger tương thích ngược)
│       ├── security/                     # [Business Services::Security] AuthSecurityService, SecurityFilter, AuditLogger
│       ├── domain/                       # [Business Services::Domain] 14 JPA Entities (5 gói con)
│       │   ├── user/                     # Account, SignInSession, Volunteer, Beneficiary, Notification
│       │   ├── campaign/                 # Campaign, Donation, PaymentTransaction
│       │   ├── volunteeractivity/        # VolunteerRegistration, VolunteerParticipation
│       │   ├── support/                  # SupportRequest, SupportReceipt
│       │   └── finance/                  # Expense, FinancialReport
│       ├── persistence/                  # [Business Services::Persistence]
│       │   ├── DB.java                   # Lớp trừu tượng CRUD (create, retrieve, update, delete)
│       │   ├── UserDB.java, CampaignDB.java, VolunteerActivityDB.java, SupportDB.java, FinanceDB.java
│       │   └── repo/                     # 12 Spring Data JPA Repositories
│       ├── external/                     # [ExternalSystemInterfaces + 2 Subsystems]
│       │   ├── interfaces/               # IPaymentSystem, INotificationSystem
│       │   ├── payment/                  # PaymentSystem (VietQR + HMAC-SHA256)
│       │   └── notification/             # NotificationSystem (SMTP), NotificationQueue, NotificationWorker (luồng đơn)
│       ├── utilities/                    # [Business Services::Utilities] ReportExportService (CSV UTF-8 BOM), RetryJob (luồng đơn + backoff), FileValidationHelper
│       └── application/                  # [Application Layer] GlobalExceptionHandler + 6 gói hoạt động / 14 Controllers
│           ├── useractivities/           # SignUpController, SignInController, CampaignLookupController
│           ├── donoractivities/          # DonationController
│           ├── volunteeractivities/      # VolunteerController
│           ├── beneficiaryactivities/    # RegisterSupportController, ListSupportRequestsController, SupportHistoryController
│           ├── adminactivities/          # UserManagementController, CampaignController, ReviewSupportController, NotifyReviewResultController
│           └── accountantactivities/     # FinancialReportController, IncomeExpenseAggregationController
│
└── frontend/src/
    ├── App.tsx                           # Gom route từ 6 phân hệ (KHÔNG sửa trực tiếp)
    ├── api/restHttpsClient.ts            # Lớp RestHttpsClient (Axios + tự gắn Bearer JWT)
    ├── context/AppStoreContext.tsx       # Store dữ liệu demo hiện tại (thay dần bằng API thật theo từng mảng)
    ├── components/                       # Layout, StatusBadge, ToastContainer
    ├── types/domain.ts                   # Interface TypeScript khớp 14 Entities
    └── features/                         # 23 Presentation Forms chia theo 6 phân hệ độc lập
        ├── auth/                         # SignInForm, SignUpForm, ForgotPasswordForm + auth.routes.tsx
        ├── campaigns/                    # CampaignListForm, CampaignSearchForm, CampaignDetailForm + campaigns.routes.tsx
        ├── donor/                        # DonationForm, PaymentQrCode, DonationPaymentForm, DonationHistoryForm, DonationDetailForm + donor.routes.tsx
        ├── volunteer/                    # VolunteerRegistrationForm, RegisteredCampaignListForm, ParticipationHistoryForm + volunteer.routes.tsx
        ├── beneficiary/                  # SupportRequestForm, SupportRequestListForm, SupportHistoryForm + beneficiary.routes.tsx
        ├── admin/                        # UserManagementForm, UserEditForm, CampaignManagementForm, CampaignEditorForm, VolunteerReviewForm, SupportReviewForm + admin.routes.tsx
        └── accountant/                   # FinancialReportForm + accountant.routes.tsx
```

---

## 5. Phân chia 5 mảng việc độc lập cho 5 thành viên

Mỗi thành viên chọn **1 mảng**, tạo đúng **1 nhánh Git riêng** từ `main`, và hoàn thiện cả **Backend (nghiệp vụ chi tiết + unit/integration test)** lẫn **Frontend (tạo `api/<module>.api.ts` nối API thật vào các Form của mảng mình)**. Xem chi tiết quy tắc nghiệp vụ, ràng buộc dữ liệu và tiêu chí nghiệm thu từng UC tại **[docs/IMPLEMENTATION_CHECKLIST_20UC.md](docs/IMPLEMENTATION_CHECKLIST_20UC.md)**.

| Mảng | Tên nhánh Git | Use Cases | Backend phụ trách (`backend/...`) | Frontend phụ trách (`frontend/src/...`) | Tiến độ & Việc cần hoàn thiện |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mảng 1: Xác thực & Bảo mật** | `feat/auth` | **2.1, 2.2, 2.3** | `application/useractivities/{SignUpController, SignInController}`<br>`security/{AuthSecurityService, SecurityFilter}` | `api/auth.api.ts`<br>`features/auth/*` *(3 Forms)* | **Đã có sẵn trên `main`**: `SecurityFilter` timeout 30p, `POST /api/auth/signout`, `SignInForm` nối JWT thật.<br>**Cần làm**: API Quên mật khẩu (UC 2.3 gửi OTP qua `NotificationSystem`), nối `SignUpForm` & `ForgotPasswordForm` với API thật + integration test. |
| **Mảng 2: Chiến dịch & Quản trị User** | `feat/campaign` | **2.4, 2.13, 2.16** | `application/useractivities/CampaignLookupController`<br>`application/adminactivities/{UserManagementController, CampaignController}` | `api/campaign.api.ts`, `api/admin.api.ts`<br>`features/campaigns/*`, `features/admin/{User*, Campaign*}` *(7 Forms)* | **UC 2.4 & 2.16 đã xong trên nhánh `feat/campaign`**.<br>**Cần làm (UC 2.13)**: Tìm kiếm/lọc user theo `keyword`/`role`/`status`, kiểm tra trùng email + `@Version`, khóa/mở khóa có lý do, nối `UserManagementForm` & `UserEditForm` vào `api/admin.api.ts` + test. |
| **Mảng 3: Quyên góp & Thanh toán QR** | `feat/donation` | **2.5, 2.6, 2.18** | `application/donoractivities/DonationController`<br>`external/payment/PaymentSystem` | `api/donation.api.ts`<br>`features/donor/*` *(4 Forms + QR)* | **Đã có sẵn trên `main`**: `PaymentSystem.verifyCallbackSignature` (HMAC-SHA256) & `RetryJob` cho `PENDING_RETRY`.<br>**Cần làm**: API `GET /api/donations/{id}` (UC 2.6), danh sách CD mở quyên góp, nối 4 form Donor vào `api/donation.api.ts`, test khóa lạc quan `@Version` & idempotency. |
| **Mảng 4: Tình nguyện viên & Thông báo** | `feat/volunteer-noti` | **2.7, 2.8, 2.9, 2.15, 2.19** | `application/volunteeractivities/VolunteerController`<br>`application/adminactivities/NotifyReviewResultController`<br>`external/notification/*` | `api/volunteer.api.ts`<br>`features/volunteer/*`, `features/admin/VolunteerReviewForm` *(4 Forms)* | **Đã hoàn thiện & merge vào `main`** (đủ 5 UC, DTO chi tiết, SMTP/Mailpit, `RetryJob` & 5/5 integration tests). |
| **Mảng 5: Người thụ hưởng & Báo cáo tài chính** | `feat/support-finance` *(hoặc `feat/finance`)* | **2.10, 2.11, 2.12, 2.14, 2.17, 2.20** | `application/beneficiaryactivities/*`<br>`application/adminactivities/ReviewSupportController`<br>`application/accountantactivities/*`<br>`utilities/ReportExportService` | `api/support.api.ts`, `api/finance.api.ts`<br>`features/beneficiary/*`, `features/admin/SupportReviewForm`, `features/accountant/*` *(5 Forms)* | **UC 2.17 & 2.20 đã xong trên nhánh `feat/finance`**.<br>**Cần làm (UC 2.10–2.12, 2.14)**: Danh sách CD mở hỗ trợ, chặn nộp trùng, API chi tiết hồ sơ/chứng từ, duyệt có `@Version` + từ chối bắt buộc có lý do + gọi UC 2.19, nối 4 form Hỗ trợ vào `api/support.api.ts` + test. |

> **Lưu ý điểm chạm duy nhất giữa Mảng 4 & Mảng 5**: `ReviewSupportController` (Mảng 5) chỉ gọi `notificationQueue.enqueueReviewResult(...)` đã có sẵn từ Phase 0 — không cần đợi Mảng 4 sửa xong `NotificationWorker`.

### Bảng đối chiếu chuẩn 20 Use Cases (`2.1`–`2.20`) theo `Use Case Design`

> **Quy ước đồng bộ với `Use Case Design` & `Identify Design Elements` (AS03):**
> - Số hiệu & tên 20 UC bên dưới là **bản chốt duy nhất** dùng chung cho báo cáo, biểu đồ và mã nguồn.
> - **UC 2.14**: file `SupportReviewForm.tsx` trong mã nguồn (theo bảng ánh xạ `Identify Design Elements`) tương ứng với lớp biên `ReviewSupportForm` trong tài liệu `Use Case Design`.
> - **UC 2.5 / 2.18 & UC 2.16**: mã nguồn tách thêm `DonationPaymentForm` (từ `DonationForm`) và `CampaignEditorForm` (từ `CampaignManagementForm`) theo `Identify Design Elements` để tiện triển khai UI.

| Mã UC | Tên Use Case chuẩn (`Use Case Design`) | Mảng | Presentation Form(s) | Controller (`Application`) | Lưu ý luồng/slice cần khớp `Use Case Design` |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **2.1** | Đăng nhập | 1 | `SignInForm` | `SignInController` | JWT + OTP 2FA (`ADMIN`/`ACCOUNTANT`), khóa 15p sau 5 lần sai, timeout 30p |
| **2.2** | Đăng ký tài khoản | 1 | `SignUpForm` | `SignUpController` | Kiểm tra trùng `username`/`email`, khởi tạo hồ sơ `Volunteer`/`Beneficiary` nếu chọn vai trò tương ứng |
| **2.3** | Quên mật khẩu | 1 | `ForgotPasswordForm` | `SignInController` | **Cần bổ sung API** xác minh tài khoản/email, gửi mã khôi phục qua `NotificationSystem` và đặt lại mật khẩu |
| **2.4** | Tra cứu chiến dịch | 2 | `CampaignListForm`, `CampaignSearchForm`, `CampaignDetailForm` | `CampaignLookupController` | Công khai (không cần đăng nhập); tìm theo từ khóa/danh mục/trạng thái; xem chi tiết + sao kê thu–chi minh bạch |
| **2.5** | Thực hiện quyên góp | 3 | `DonationForm` *(+ `DonationPaymentForm`)* | `DonationController` | Liệt kê CD mở quyên góp, khởi tạo `Donation` + `PaymentTransaction`, gọi `IPaymentSystem` |
| **2.6** | Xem lịch sử quyên góp | 3 | `DonationHistoryForm`, `DonationDetailForm` | `DonationController` | Danh sách quyên góp của Nhà hảo tâm + **cần bổ sung API xem chi tiết** (`GET /api/donations/{donationId}`) |
| **2.7** | Đăng ký tham gia chiến dịch | 4 | `VolunteerRegistrationForm` | `VolunteerController` | Đã hoàn thiện (Mảng 4): tải CD mở tuyển, nạp hồ sơ `Volunteer`, kiểm tra trùng & chỉ tiêu |
| **2.8** | Xem danh sách chiến dịch đã đăng ký | 4 | `RegisteredCampaignListForm` | `VolunteerController` | Đã hoàn thiện (Mảng 4): danh sách + xem chi tiết đơn đăng ký |
| **2.9** | Xem lịch sử tham gia | 4 | `ParticipationHistoryForm` | `VolunteerController` | Đã hoàn thiện (Mảng 4): danh sách + chi tiết + đánh dấu `COMPLETED` |
| **2.10** | Đăng ký nhận hỗ trợ | 5 | `SupportRequestForm` | `RegisterSupportController` | **Cần bổ sung** danh sách CD mở hỗ trợ, chặn nộp trùng cùng chiến dịch, kiểm tra hạn mức/hồ sơ minh chứng |
| **2.11** | Xem danh sách đăng ký nhận hỗ trợ | 5 | `SupportRequestListForm` | `ListSupportRequestsController` | Danh sách hồ sơ đã nộp + **cần bổ sung** xem chi tiết hồ sơ theo từng đơn |
| **2.12** | Xem lịch sử nhận hỗ trợ | 5 | `SupportHistoryForm` | `SupportHistoryController` | Danh sách chứng từ `SupportReceipt` + **cần bổ sung** xem chi tiết chứng từ |
| **2.13** | Quản lý người dùng | 2 | `UserManagementForm`, `UserEditForm` | `UserManagementController` | **Cần bổ sung** tìm kiếm/lọc theo `role` & `status`, xem chi tiết, cập nhật (kiểm tra trùng email, `@Version`), khóa/mở khóa có lý do |
| **2.14** | Duyệt hồ sơ người thụ hưởng | 5 | `SupportReviewForm` *(`ReviewSupportForm` trong UCD)* | `ReviewSupportController` | Danh sách chờ duyệt + xem chi tiết; duyệt (tạo `SupportReceipt`, `@Version`) hoặc từ chối bắt buộc có lý do + gọi UC 2.19 |
| **2.15** | Duyệt đăng ký tham gia chiến dịch | 4 | `VolunteerReviewForm` | `VolunteerController` | Đã hoàn thiện (Mảng 4): lọc trạng thái, duyệt (tăng `approvedVolunteers`, tạo `VolunteerParticipation`) / từ chối có lý do + gọi UC 2.19 |
| **2.16** | Quản lý chiến dịch | 2 | `CampaignManagementForm` *(+ `CampaignEditorForm`)* | `CampaignController` | Xem/tìm kiếm, tạo mới, cập nhật (`endDate >= startDate`, `maxVolunteers >= approvedVolunteers`, `@Version`), kết thúc (`CLOSED`/`COMPLETED`); **không xóa chiến dịch**, chiến dịch đã kết thúc chỉ được xem |
| **2.17** | Lập báo cáo tài chính | 5 | `FinancialReportForm` | `FinancialReportController` | Gọi UC 2.20 tổng hợp thu–chi theo phạm vi & khoảng ngày, lưu bảng trung gian `financial_report_donation`/`expense`, xem chi tiết & xuất CSV |
| **2.18** | Thanh toán trực tuyến | 3 | `DonationPaymentForm` *(`DonationForm` trong UCD)* | `DonationController` + `PaymentSystem` | Tích hợp `IPaymentSystem` (VietQR), xác thực HMAC-SHA256 trên Webhook, chống xử lý trùng (Idempotency) & `RetryJob` |
| **2.19** | Thông báo kết quả xét duyệt | 4 | *(Tích hợp trên `Layout` & `VolunteerReviewForm`)* | `NotifyReviewResultController` + `NotificationSystem` | Đã hoàn thiện (Mảng 4): hàng đợi bất đồng bộ `@Async`, gửi email SMTP/Mailpit, lưu `PENDING_RETRY` & cơ chế gửi lại |
| **2.20** | Tổng hợp dữ liệu thu chi | 5 | *(Gọi từ `FinancialReportForm` / `FinancialReportController`)* | `IncomeExpenseAggregationController` | **Cần hoàn thiện** lọc tổng hợp thu–chi chính xác theo `campaignId` + `fromDate`/`toDate` và ghi nhận khoản chi `Expense` |

---

## 6. Danh sách REST API Endpoints hiện có

Tất cả endpoint đều trả về cấu trúc thống nhất `ApiResponse<T>`:
```json
{
  "success": true,
  "message": "OK",
  "data": { ... },
  "timestamp": "2026-12-09T22:00:00"
}
```

| Nhóm | Method & Endpoint | Quyền (`@PreAuthorize`) | Use Case |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/signin` • `POST /api/auth/signout` | Public / Authenticated | UC 2.1 Đăng nhập (JWT + OTP nếu Admin/Kế toán) & Đăng xuất hủy `SignInSession` |
| **Auth** | `POST /api/auth/signup` | Public | UC 2.2 Đăng ký tài khoản |
| **Auth** | *(Mảng 1 bổ sung)* `POST /api/auth/forgot-password` • `POST /api/auth/reset-password` | Public | UC 2.3 Quên mật khẩu (gửi mã khôi phục qua `NotificationSystem`) |
| **Campaign** | `GET /api/campaigns?keyword=&category=&status=` • `GET /api/campaigns/{campaignId}` | Public | UC 2.4 Tra cứu, tìm kiếm & xem chi tiết chiến dịch |
| **Donor** | `POST /api/donations` | `DONOR` | UC 2.5 Khởi tạo quyên góp + chuỗi QR |
| **Donor** | `GET /api/donations/my-history` *(Mảng 3 bổ sung `GET /api/donations/{id}`)* | `DONOR` | UC 2.6 Xem lịch sử & chi tiết quyên góp |
| **Donor** | `POST /api/payments/webhook/callback` | Public (HMAC) | UC 2.18 Thanh toán trực tuyến — Webhook đối soát ACID + Idempotency |
| **Volunteer** | `GET /api/volunteers/campaigns/open` • `GET /api/volunteers/registrations/prepare` • `POST /api/volunteers/registrations` | `VOLUNTEER` | UC 2.7 Đăng ký tham gia chiến dịch |
| **Volunteer** | `GET /api/volunteers/registrations/my` • `GET /api/volunteers/registrations/{id}` | `VOLUNTEER` / `ADMIN` | UC 2.8 Xem danh sách & chi tiết chiến dịch đã đăng ký |
| **Volunteer** | `GET /api/volunteers/participations/my` • `GET /api/volunteers/participations/{id}` • `POST /api/volunteers/participations/{id}/complete` | `VOLUNTEER` / `ADMIN` | UC 2.9 Xem lịch sử tham gia & xác nhận hoàn thành |
| **Support** | `POST /api/support/requests` | `BENEFICIARY` | UC 2.10 Đăng ký nhận hỗ trợ |
| **Support** | `GET /api/support/requests/my` | `BENEFICIARY` | UC 2.11 Xem danh sách đăng ký nhận hỗ trợ |
| **Support** | `GET /api/support/history/my` | `BENEFICIARY` | UC 2.12 Xem lịch sử nhận hỗ trợ |
| **Admin** | `GET /api/admin/users` • `PUT /api/admin/users/{id}` • `POST /api/admin/users/{id}/toggle-lock` | `ADMIN` | UC 2.13 Quản lý người dùng |
| **Admin** | `GET /api/admin/support-requests/pending` • `POST /api/admin/support-requests/{id}/review` | `ADMIN` | UC 2.14 + 2.19 Duyệt hồ sơ người thụ hưởng + gửi thông báo |
| **Admin** | `GET /api/volunteers/registrations/pending` • `POST /api/volunteers/registrations/{id}/{approve,reject,review}` | `ADMIN` | UC 2.15 + 2.19 Duyệt đăng ký tham gia chiến dịch + gửi thông báo |
| **Admin** | `POST /api/admin/campaigns` • `PUT /api/admin/campaigns/{id}` • `POST /api/admin/campaigns/{id}/close` | `ADMIN` | UC 2.16 Quản lý chiến dịch |
| **Notification** | `GET /api/notifications/my` • `GET /api/notifications/{all,pending-retry}` • `POST /api/notifications/{id}/retry` | Authenticated / `ADMIN` | UC 2.19 Thông báo kết quả xét duyệt & gửi lại khi `PENDING_RETRY` |
| **Finance** | `GET /api/finance/reports` • `POST /api/finance/reports` • `GET /api/finance/reports/{id}/export` | `ACCOUNTANT` | UC 2.17 Lập & xuất CSV báo cáo tài chính |
| **Finance** | `GET /api/finance/aggregation?campaignId=` • `POST /api/finance/aggregation/expenses` | `ACCOUNTANT` | UC 2.20 Tổng hợp dữ liệu thu chi & ghi nhận khoản chi |

---

## 7. Hướng dẫn nối Frontend với API Backend thật

Tạo file `frontend/src/api/<ten-mang>.api.ts` riêng cho mảng của bạn và dùng sẵn `restHttpsClient` (đã tự động gắn header `Authorization: Bearer <token>` từ `localStorage`):

```ts
// Ví dụ: frontend/src/api/campaign.api.ts
import { restHttpsClient } from './restHttpsClient';
import { Campaign } from '../types/domain';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const campaignApi = {
  search: (params?: { keyword?: string; category?: string; status?: string }) =>
    restHttpsClient.get<ApiResponse<Campaign[]>>('/campaigns', { params }),

  getDetail: (campaignId: string) =>
    restHttpsClient.get<ApiResponse<Campaign>>(`/campaigns/${campaignId}`),
};
```

> Lưu ý: Màn hình `SignInForm` (`/auth/signin`) trên `main` đã nối sẵn `POST /api/auth/signin` (tự động lưu JWT thật vào `localStorage.charity_jwt_token` và gọi `POST /api/auth/signout` khi đăng xuất; nếu Backend chưa chạy thì tự fallback sang chế độ Demo offline). Do đó các thành viên chỉ cần đăng nhập bằng tài khoản mẫu ở Mục 3 để kiểm thử API thật ngay trên trình duyệt.

---

## 8. Quy trình Git & Quy tắc tránh Conflict

### Mô hình nhánh (GitHub Flow — 2 tầng siêu gọn)
- `main`: Nhánh chính duy nhất của cả nhóm (được bảo vệ bởi GitHub Actions CI tự check build Frontend + test Backend).
- `feat/<mang>`: Nhánh làm việc riêng của từng thành viên (`feat/auth`, `feat/campaign`, `feat/donation`, `feat/volunteer-noti`, `feat/support-finance`).

### 6 Quy tắc vàng chống Conflict
1. **KHÔNG tự ý sửa các file lõi dùng chung trên nhánh feature**:
   - Backend: `pom.xml`, `application.yml`, `SecurityConfig.java`, `V1__init_schema.sql`, `V2__seed_data.sql`.
   - Frontend: `package.json`, `App.tsx`, `Layout.tsx`, `types/domain.ts`.
   - *Nếu cần thêm thư viện hoặc sửa file lõi*: nhắn lên nhóm chat để mở 1 PR nhỏ riêng chỉ sửa đúng file đó vào `main`, sau đó cả nhóm `git pull`.
2. **Phân quyền trực tiếp trên Controller bằng `@PreAuthorize`**: Không sửa `SecurityConfig.java`.
3. **Thêm/sửa màn hình trong file route riêng**: Chỉ sửa `features/<mang>/<mang>.routes.tsx`, không sửa `App.tsx`.
4. **Cần thêm cột/bảng DB thì tạo file Flyway mới**: Tạo `V3__mo_ta_ngan.sql` (tuyệt đối không sửa file `V1` hay `V2` đã chạy vì Flyway sẽ báo lỗi checksum).
5. **Chỉ sửa code trong thư mục thuộc mảng của mình**: Luôn chạy `git status` kiểm tra trước khi `git commit`.
6. **Commit nhỏ, tạo Pull Request sớm (2 ngày/lần)**: Tạo PR vào `main`, chờ 2 dấu tích xanh CI (Frontend + Backend) rồi bấm **Squash and merge**.

### 5 lệnh Git chuẩn mỗi buổi code
```powershell
# 1. Cập nhật nhánh main mới nhất trước khi code
git checkout main
git pull origin main

# 2. Tạo nhánh lần đầu (hoặc chuyển sang nhánh của bạn) và rebase theo main
git checkout -b feat/campaign      # chỉ dùng -b ở lần đầu tiên
# Các lần sau:
# git checkout feat/campaign
# git rebase main

# 3. Kiểm tra file mình vừa sửa (đảm bảo không đụng file người khác)
git status

# 4. Commit theo chuẩn Conventional Commits (feat / fix / docs / refactor / test)
git add .
git commit -m "feat(campaign): connect CampaignListForm to GET /api/campaigns"

# 5. Đẩy lên GitHub và tạo Pull Request vào nhánh main (KHÔNG push thẳng vào main)
git push -u origin feat/campaign
```

---

## 9. Quy chuẩn giao diện (Design System)

Đọc đầy đủ tại [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md). Tóm tắt nhanh cho cả nhóm giữ đồng bộ UI:
- **Màu chủ đạo**: Primary `#0891B2` (`primary-600`), CTA Quyên góp `#F97316` (`cta-500`), Nền `#F8FAFC` (`bg-slate-50`), Card `#FFFFFF`.
- **Font chữ**: Tiêu đề `Be Vietnam Pro` (`font-heading`), nội dung `Noto Sans`, **bắt buộc dùng class `tabular-nums`** cho mọi ô số tiền VND & bảng thu chi để các chữ số thẳng hàng.
- **Icon**: Dùng đồng nhất thư viện `lucide-react` — **không dùng emoji làm icon**.
- **Trạng thái**: Dùng sẵn component `<StatusBadge status={...} />` (`OPEN`, `CLOSED`, `PENDING`, `APPROVED`, `REJECTED`, `SUCCESS`, `PENDING_RETRY`, `LOCKED`...).

---

## 10. Xử lý lỗi thường gặp (Troubleshooting)

1. **Lỗi Flyway `Validate failed: Migrations have failed validation (checksum mismatch)`**:
   - Nguyên nhân: Lỡ sửa file `V1__init_schema.sql` hoặc `V2__seed_data.sql` sau khi MySQL đã tạo bảng.
   - Cách xử lý (khi dev local): Reset volume Docker bằng `docker compose down -v` rồi `docker compose up -d` và chạy lại Backend.
2. **Máy không cài Docker hoặc Docker nặng**:
   - Chạy Backend với profile `h2`: `mvn spring-boot:run -Dspring-boot.run.profiles=h2` (hoặc đặt Active profiles = `h2` trong IntelliJ).
3. **Lỗi cổng bị chiếm (`Port 8080 / 3306 / 5173 already in use`)**:
   - Nếu máy đã cài MySQL Workbench/XAMPP chạy sẵn port `3306`: tắt dịch vụ MySQL cũ hoặc đổi port ngoài trong `docker-compose.yml` thành `"3307:3306"` và cập nhật `application-dev.yml`.
4. **Frontend gọi `/api/...` bị lỗi 401/403**:
   - Kiểm tra đã đăng nhập đúng vai trò yêu cầu của endpoint đó chưa (xem bảng ở Mục 6) và kiểm tra `localStorage.getItem('charity_jwt_token')`.
5. **Lỗi `npm run build` hoặc TypeScript đỏ gạch**:
   - Chạy `cd frontend && npm run build` trước khi push PR để đảm bảo 0 lỗi TypeScript.
