# Kiến Trúc Project, Phân Công Nhóm 5, Quy Trình Git & Môi Trường Dev Live-Reload

> Dựa trên toàn bộ bộ tài liệu thiết kế trong **AS01** (`Use Case Model`, `Supplementary Specification`), **AS02** (`Architectural Analysis`, `Use Case Analysis`) và **AS03** (`Architecture Handbook`, `Identify Design Elements`, `Describe the Run-time Architecture`, `Describe Distribution Architecture`, `Database Design`, `Subsystem Design`, `Use Case Design`).

---

## 1. Gợi Ý Kiến Trúc Project (Java Spring Boot + MySQL + React/Vite)

### 1.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart LR
    subgraph Client["Client Node (Browser - Vite Dev :5173)"]
        UI["React + TypeScript + TailwindCSS (23 Forms)"]
        HTTP["RestHttpsClient (Axios + JWT Interceptor)"]
        UI --> HTTP
    end

    subgraph Server["Application Server Node (JVM / Spring Boot 3.3.5 — 2 tiến trình)"]
        subgraph ApiProc["ApplicationServerProcess (charity-api / profile: api)"]
            Filter["SecurityFilter (JWT 30p/24h + 401/403 RBAC)"]
            App["Application Layer (GlobalExceptionHandler + 6 Activity Packages / 14 Controllers)"]
            Biz["Business Services (Domain, Persistence DAO, Security + AuditLogger, Utilities)"]
            SubPay["PaymentSystem (IPaymentSystem — HMAC-SHA256)"]
            Filter --> App --> Biz
            App --> SubPay
        end
        subgraph WorkerProc["NotificationWorkerProcess Singleton (notification-worker / profile: worker)"]
            Queue["NotificationQueue -> NotificationWorker (1) & RetryJob (1)"]
            SubNoti["NotificationSystem (INotificationSystem)"]
            Queue --> SubNoti
        end
        App -.->|"Async durable queue"| Queue
    end

    subgraph Infra["Database & External Services"]
        DB["MySQL 8 (:3306) - 16 Tables + Flyway"]
        PayGW["Mock Payment Gateway (VNPay/MoMo Simulator)"]
        Mail["Mailpit SMTP (:1025 / Web UI :8025)"]
    end

    HTTP -->|"REST JSON /api/**"| Filter
    Biz -->|"Spring Data JPA + @Version"| DB
    SubPay -->|"Callback + Idempotency"| PayGW
    SubNoti -->|"@Async + PENDING_RETRY"| Mail
```

### 1.2. Cấu trúc Monorepo (ánh xạ 1-1 với các gói OOAD trong Assignment 03)

Đặt cả `backend`, `frontend` và `docker-compose.yml` trong **1 Git repository duy nhất (Monorepo)** để 5 thành viên dễ đồng bộ API, chỉ cần clone 1 lần.

```text
charity-support-system/
├── docker-compose.yml              # MySQL 8 + Mailpit (xem email test) + Adminer
├── .editorconfig                   # Thống nhất indent, charset UTF-8
├── .gitattributes                  # Bắt buộc LF trên mọi máy Windows/macOS (tránh conflict ảo)
├── README.md                       # Hướng dẫn chạy 3 bước cho cả nhóm
│
├── backend/                        # Java 21 + Spring Boot 3.3 + Maven
│   ├── pom.xml
│   └── src/main/
│       ├── resources/
│       │   ├── application.yml           # Cấu hình chung (Tomcat threads, HikariCP, Multipart 5MB, JWT, SMTP)
│       │   ├── application-dev.yml       # Profile chạy MySQL Docker (mặc định)
│       │   ├── application-h2.yml        # Profile chạy H2 in-memory (máy yếu không cài Docker)
│       │   ├── application-api.yml       # Profile tách tiến trình ApplicationServerProcess (charity-api)
│       │   ├── application-worker.yml    # Profile tách tiến trình NotificationWorkerProcess (notification-worker)
│       │   └── db/migration/
│       │       ├── V1__init_schema.sql   # 16 bảng chuẩn hóa từ ERD
│       │       └── V2__seed_data.sql     # 5 tài khoản mẫu (5 vai trò) + chiến dịch mẫu
│       └── java/com/ooad/charity/
│           ├── CharityApplication.java
│           ├── config/                   # SecurityConfig (401/403), RuntimeConcurrencyConfig (8 luồng), OpenApiConfig, DataSeeder
│           ├── common/                   # ApiResponse, BusinessException (và AuditLogger tương thích ngược)
│           │
│           ├── security/                 # [Business Services::Security]
│           │   ├── AuthSecurityService.java   # BCrypt, strong password, JWT, TOTP OTP, lock 15p sau 5 lần sai
│           │   ├── SecurityFilter.java        # JwtAuthenticationFilter + check session 30p/24h
│           │   └── AuditLogger.java           # Nhật ký kiểm toán bảo mật & nghiệp vụ
│           │
│           ├── domain/                   # [Business Services::Domain] - 14 Entities (5 gói con)
│           │   ├── user/                 # Account, SignInSession, Volunteer, Beneficiary, Notification
│           │   ├── campaign/             # Campaign, Donation, PaymentTransaction
│           │   ├── volunteeractivity/    # VolunteerRegistration, VolunteerParticipation
│           │   ├── support/              # SupportRequest, SupportReceipt
│           │   └── finance/              # Expense, FinancialReport
│           │
│           ├── persistence/              # [Business Services::Persistence]
│           │   ├── DB.java               # Lớp trừu tượng DB (create, retrieve, update, delete)
│           │   ├── UserDB.java           # DAO gói User (bọc JPA Repositories)
│           │   ├── CampaignDB.java       # DAO gói Campaign (+ isAlreadyProcessed)
│           │   ├── VolunteerActivityDB.java
│           │   ├── SupportDB.java
│           │   ├── FinanceDB.java
│           │   └── repo/                 # Các Spring Data JPA Repository nội bộ
│           │
│           ├── external/                 # [ExternalSystemInterfaces + 2 Subsystems]
│           │   ├── interfaces/
│           │   │   ├── IPaymentSystem.java
│           │   │   └── INotificationSystem.java
│           │   ├── payment/              # «subsystem» PaymentSystem (VietQR + HMAC-SHA256)
│           │   └── notification/         # «subsystem» NotificationSystem + NotificationQueue + NotificationWorker (luồng đơn)
│           │
│           ├── utilities/                # [Business Services::Utilities]
│           │   ├── ReportExportService.java   # Xuất báo cáo tài chính CSV UTF-8 BOM
│           │   ├── RetryJob.java              # Tác vụ định kỳ đơn luồng RetryJob (1) + backoff
│           │   └── FileValidationHelper.java  # Kiểm tra tệp minh chứng ảnh/PDF <= 5MB (AS01 Mục 7.2.1)
│           │
│           └── application/              # [Application Layer] - GlobalExceptionHandler + 6 gói hoạt động (14 Controllers)
│               ├── GlobalExceptionHandler.java
│               ├── useractivities/       # SignUpController, SignInController, CampaignLookupController + dto/
│               ├── donoractivities/      # DonationController + dto/
│               ├── volunteeractivities/  # VolunteerController + dto/
│               ├── beneficiaryactivities/# RegisterSupportController, ListSupportRequestsController, SupportHistoryController + dto/
│               ├── adminactivities/      # UserManagementController, CampaignController, ReviewSupportController, NotifyReviewResultController + dto/
│               └── accountantactivities/ # FinancialReportController, IncomeExpenseAggregationController + dto/
│
└── frontend/                       # React 18 + Vite + TypeScript + TailwindCSS + React Router
    ├── package.json
    ├── vite.config.ts              # Proxy /api -> http://localhost:8080 (không lỗi CORS)
    └── src/
        ├── main.tsx
        ├── App.tsx                 # Gom route mảng từ 6 feature (không ai sửa file này)
        ├── api/
        │   ├── restHttpsClient.ts  # [Presentation] Đóng gói Axios + gắn JWT + handle 401/403
        │   ├── auth.api.ts
        │   ├── campaign.api.ts
        │   ├── donation.api.ts
        │   ├── volunteer.api.ts
        │   ├── support.api.ts
        │   ├── admin.api.ts
        │   └── finance.api.ts
        ├── components/             # UI dùng chung: Navbar, Sidebar, ProtectedRoute, Modal, StatusBadge, Pagination
        ├── context/                # AuthContext (lưu user, role, token, auto-logout 30p)
        └── features/               # 23 Forms chia độc lập theo module
            ├── auth/               # SignUpForm, SignInForm, ForgotPasswordForm + auth.routes.tsx
            ├── campaigns/          # CampaignListForm, CampaignSearchForm, CampaignDetailForm + campaigns.routes.tsx
            ├── donor/              # DonationForm, DonationPaymentForm, DonationHistoryForm, DonationDetailForm + MockGatewayPage + donor.routes.tsx
            ├── volunteer/          # VolunteerRegistrationForm, RegisteredCampaignListForm, ParticipationHistoryForm + volunteer.routes.tsx
            ├── beneficiary/        # SupportRequestForm, SupportRequestListForm, SupportHistoryForm + beneficiary.routes.tsx
            ├── admin/              # UserManagementForm, UserEditForm, CampaignManagementForm, CampaignEditorForm, VolunteerReviewForm, SupportReviewForm + admin.routes.tsx
            └── accountant/         # FinancialReportForm + accountant.routes.tsx
```

---

## 2. Phân Chia Công Việc Cho 5 Thành Viên (Không Cần Team Lead)

Để 5 người làm song song mượt mà mà không cần ai quản lý phức tạp, tách công việc thành **Khung nền (Phase 0 — do bạn khởi tạo sẵn 1 lần)** và **5 Mảng việc cắt dọc độc lập (Vertical Slice: tự làm cả Backend + Frontend cho mảng của mình)** để 5 thành viên tự chọn nhận (gợi ý gắn theo UC từng bạn đã vẽ ở Assignment 03 nếu muốn):

### Phase 0 — Khung nền chung (Bạn dựng sẵn trước khi cả nhóm clone)
- Tạo cấu trúc Monorepo (`backend/`, `frontend/`, `docker-compose.yml`, `.gitattributes`, `.editorconfig`).
- Tạo sẵn `V1__init_schema.sql` (16 bảng từ ERD) + `V2__seed_data.sql` (5 tài khoản mẫu cho 5 vai trò + vài chiến dịch mẫu).
- Tạo sẵn **14 lớp Entity**, **5 khung DAO (`UserDB`, `CampaignDB`, `VolunteerActivityDB`, `SupportDB`, `FinanceDB`)**, `GlobalExceptionHandler`, `SecurityFilter` + `AuthSecurityService` (JWT), interface `IPaymentSystem`, `INotificationSystem`, `NotificationQueue`.
- Tạo sẵn khung Frontend (`Layout`, `Navbar`, `Sidebar`, `AuthContext`, `restHttpsClient.ts`, `App.tsx` gom sẵn 6 file `*.routes.tsx` rỗng).
- Đẩy lên nhánh `main` -> **từ lúc này cả 5 người chỉ việc `git pull` và code trong thư mục của mảng mình chọn!**

### 5 Mảng việc độc lập (5 thành viên chia nhau, mỗi người 1 mảng)

| Mảng việc | Phân hệ phụ trách | Use Cases (Đủ 20/20) | Backend sở hữu (Đủ 14 Controller) | Frontend sở hữu (Đủ 23 Forms) |
| :--- | :--- | :--- | :--- | :--- |
| **Mảng 1** | **Xác thực, Bảo mật & Tài khoản**<br>*(gọn nhất — phù hợp cho bạn vì bạn đã làm Phase 0)* | **2.1** Đăng nhập (gồm OTP Admin/Kế toán, khóa 15p sau 5 lần sai)<br>**2.2** Đăng ký tài khoản<br>**2.3** Quên mật khẩu | `UserDB` (auth), hoàn thiện `AuthSecurityService`<br>`SignUpController`, `SignInController` | `SignUpForm`, `SignInForm`, `ForgotPasswordForm` *(3 Forms)* |
| **Mảng 2** | **Chiến dịch & Quản trị Người dùng**<br>*(khớp UC 2.4, 2.13, 2.16)* | **2.4** Tra cứu chiến dịch<br>**2.13** Quản lý người dùng<br>**2.16** Quản lý chiến dịch | `CampaignDB` (Campaign CRUD/search), `UserDB` (Admin CRUD/lock)<br>`CampaignLookupController`, `UserManagementController`, `CampaignController` | `CampaignListForm`, `CampaignSearchForm`, `CampaignDetailForm`, `UserManagementForm`, `UserEditForm`, `CampaignManagementForm`, `CampaignEditorForm` *(7 Forms)* |
| **Mảng 3** | **Quyên góp & Cổng Thanh toán**<br>*(Subsystem Payment + Concurrency)* | **2.5** Thực hiện quyên góp<br>**2.6** Xem lịch sử quyên góp<br>**2.18** Thanh toán trực tuyến | `CampaignDB` (Donation, PaymentTransaction), `PaymentSystem` + Mock Gateway API, `@Version`, Idempotency, `RetryJob` (giao dịch)<br>`DonationController` | `DonationForm`, `DonationPaymentForm`, `DonationHistoryForm`, `DonationDetailForm` + trang giả lập cổng thanh toán *(4 Forms)* |
| **Mảng 4** | **Tình nguyện viên & Thông báo xét duyệt**<br>*(khớp UC 2.7–2.9, 2.15, 2.19)* | **2.7** Đăng ký tham gia CD<br>**2.8** Xem DS đã đăng ký<br>**2.9** Xem lịch sử tham gia<br>**2.15** Duyệt ĐK tình nguyện<br>**2.19** Thông báo KQ xét duyệt | `VolunteerActivityDB`, `NotificationSystem`, `NotificationQueue`, `NotificationWorker`, `RetryJob` (thông báo)<br>`VolunteerController`, `NotifyReviewResultController` | `VolunteerRegistrationForm`, `RegisteredCampaignListForm`, `ParticipationHistoryForm`, `VolunteerReviewForm` *(4 Forms)* |
| **Mảng 5** | **Người thụ hưởng & Báo cáo tài chính**<br>*(Support + Finance + Export)* | **2.10** Đăng ký nhận hỗ trợ<br>**2.11** Xem danh sách đăng ký nhận hỗ trợ<br>**2.12** Xem lịch sử nhận hỗ trợ<br>**2.14** Duyệt hồ sơ người thụ hưởng<br>**2.17** Lập báo cáo tài chính<br>**2.20** Tổng hợp dữ liệu thu chi | `SupportDB`, `FinanceDB`, `ReportExportService`<br>`RegisterSupportController`, `ListSupportRequestsController`, `SupportHistoryController`, `ReviewSupportController`, `FinancialReportController`, `IncomeExpenseAggregationController` | `SupportRequestForm`, `SupportRequestListForm`, `SupportHistoryForm`, `SupportReviewForm` *(`ReviewSupportForm` trong UCD)*, `FinancialReportForm` *(5 Forms)* |

> **Đồng bộ chuẩn 20 Use Cases (`2.1`–`2.20`) với `Use Case Design` (AS03):**
> - Toàn bộ mã số & tên 20 UC khớp 1-1 với tài liệu `Use Case Design` (xem bảng chi tiết đầy đủ 20/20 UC trong `README.md`).
> - Quy ước ánh xạ Form giữa `Use Case Design` và `Identify Design Elements` / mã nguồn: `ReviewSupportForm` (UC 2.14) ↔ `SupportReviewForm.tsx`; `DonationForm` (UC 2.5/2.18) tách thêm `DonationPaymentForm.tsx`; `CampaignManagementForm` (UC 2.16) tách thêm `CampaignEditorForm.tsx`.

### Lộ trình 3 bước phối hợp nhẹ nhàng
1. **Bước 1 — Dựng khung Phase 0 (Ngày 1–2)**: Bạn dựng xong khung chung + đẩy lên `main`. 4 bạn còn lại trong lúc này cài sẵn môi trường (JDK 21, Node 20, Docker/MySQL) và nhận mảng việc.
2. **Bước 2 — 5 người code song song (Ngày 3–8)**:
   - Mỗi người tạo 1 nhánh riêng theo mảng mình nhận (`feat/auth`, `feat/campaign`, `feat/donation`, `feat/volunteer-noti`, `feat/support-finance`) từ `main` và code độc lập.
   - **Điểm chạm duy nhất giữa Mảng 5 (UC 2.14) và Mảng 4 (UC 2.19)**: Đã có sẵn interface `NotificationQueue.enqueueReviewResult(accountId, title, content)` từ Phase 0, nên người làm Mảng 5 cứ gọi thẳng mà không cần đợi người làm Mảng 4 xong.
3. **Bước 3 — Ghép & Demo (Ngày 9–11)**: Cả nhóm merge PR vào `main` (chờ CI xanh), chạy thử luồng liên hoàn 5 vai trò (tạo chiến dịch -> quyên góp -> đăng ký TNV/hỗ trợ -> Admin duyệt -> xem email trên Mailpit -> Kế toán xuất báo cáo) rồi chụp ảnh đưa vào `Demo Program.docx`.

---

## 3. Cách Commit & Làm Việc Git KHÔNG Bị Conflict

### 3.1. Mô hình nhánh đơn giản (GitHub Flow — 2 tầng)

```mermaid
flowchart LR
    M["main (Nhánh chính duy nhất — luôn xanh CI)"]
    F1["feat/auth"]
    F2["feat/campaign"]
    F3["feat/donation"]
    F4["feat/volunteer-noti"]
    F5["feat/support-finance"]

    F1 -->|"Pull Request + CI"| M
    F2 -->|"Pull Request + CI"| M
    F3 -->|"Pull Request + CI"| M
    F4 -->|"Pull Request + CI"| M
    F5 -->|"Pull Request + CI"| M
```

### 3.2. 6 Quy Tắc Vàng Chống Conflict (Giảm 95% khả năng xung đột)

1. **Đóng băng file dùng chung sau Phase 0**:
   - Các file hay conflict nhất là: `pom.xml`, `package.json`, `application.yml`, `SecurityConfig.java`, `App.tsx`, `V1__init_schema.sql`.
   - Bạn cài sẵn đủ thư viện cần thiết cho cả 5 mảng ngay ở Phase 0. Sau đó **không ai tự ý sửa các file này trên nhánh feature**; nếu ai thật sự cần thêm thư viện -> nhắn lên nhóm chat, mở 1 PR nhỏ riêng chỉ thêm đúng thư viện vào `main` rồi cả nhóm `git pull`.
2. **Phân quyền bằng Annotation `@PreAuthorize` thay vì sửa `SecurityConfig.java`**:
   - Nhờ bật `@EnableMethodSecurity`, mỗi người tự ghi `@PreAuthorize("hasRole('ADMIN')")` hoặc `@PreAuthorize("hasAnyRole('DONOR','VOLUNTEER')")` ngay trên Controller của mình. Không bao giờ 2 người cùng sửa 1 dòng trong `SecurityConfig.java`.
3. **Tách file Route và API trên Frontend theo module**:
   - Trong `App.tsx`, khai báo sẵn ở Phase 0:
     ```tsx
     const routes = [
       ...authRoutes,
       ...campaignRoutes,
       ...donorRoutes,
       ...volunteerRoutes,
       ...beneficiaryRoutes,
       ...adminRoutes,
       ...accountantRoutes,
     ];
     ```
   - Mỗi người chỉ thêm/sửa màn hình trong file `<module>.routes.tsx` và `<module>.api.ts` của riêng mình -> **0% conflict trên `App.tsx`**.
4. **Không sửa trực tiếp file Entity hoặc `V1__init_schema.sql` sau Phase 0**:
   - Nếu cần thêm cột hoặc index, tạo file migration mới (ví dụ `V3__add_index_donation.sql`) — Flyway tự chạy tuần tự, không bao giờ đè file `V1`.
5. **Ép chuẩn xuống dòng LF bằng `.gitattributes`**:
   - Windows mặc định dùng `CRLF`, macOS dùng `LF` -> rất hay báo conflict toàn bộ file dù chỉ sửa 1 dòng. Thêm `.gitattributes` ngay từ commit đầu tiên sẽ triệt tiêu hoàn toàn lỗi này.
6. **Commit nhỏ, PR sớm (2 ngày/lần)**:
   - Đừng ôm code 1 tuần mới push. Xong 1 Use Case (hoặc xong phần Backend của 1 UC) là tạo Pull Request merge vào `main` ngay khi 2 dấu tích xanh CI pass.

### 3.3. Quy trình 5 lệnh Git hằng ngày cho từng thành viên

```powershell
# 1. Trước khi bắt đầu code mỗi buổi: cập nhật nhánh main mới nhất
git checkout main
git pull origin main

# 2. Chuyển sang nhánh của mình và ghép cập nhật mới từ main (tránh conflict muộn)
git checkout feat/campaign
git rebase main

# 3. Code xong 1 phần nhỏ -> kiểm tra file thay đổi (CHẮC CHẮN không lỡ sửa file của người khác)
git status

# 4. Commit theo chuẩn Conventional Commits
git add .
git commit -m "feat(campaign): implement UC 2.16 create and close campaign API"

# 5. Đẩy lên GitHub và tạo Pull Request vào nhánh main (KHÔNG push thẳng vào main)
git push origin feat/campaign
```

> [!TIP]
> **Kết hợp GitHub Actions CI + Squash Merge**: Mỗi PR vào `main` chỉ bấm **Squash and merge** sau khi thấy cả 2 dấu tích xanh (`Frontend` & `Backend`).

---

## 4. Cách Chạy Project Ngay Khi Đang Code (Vừa Xem Vừa Sửa — Live Reload)

Thiết lập để mỗi thành viên chỉ cần **bấm `Ctrl + S` trong IDE là thấy thay đổi ngay trên trình duyệt**, không cần build tay hay khởi động lại thủ công.

### 4.1. Lớp Hạ Tầng (1 lệnh chạy MySQL + Mailpit xem Email thật)

Chạy 1 lần ở thư mục gốc:
```powershell
docker compose up -d
```
- **MySQL 8**: `localhost:3306` (database `charity_db`, tự động chạy Flyway tạo 16 bảng & seed data ngay khi Spring Boot bật).
- **Mailpit Web UI**: Mở `http://localhost:8025` — mọi email gửi từ UC 2.3 (Quên mật khẩu) và UC 2.19 (Thông báo kết quả xét duyệt) sẽ hiện ngay trên hộp thư ảo này, cực kỳ trực quan khi demo!
- **Adminer (xem bảng MySQL trên web)**: Mở `http://localhost:8081` (không cần cài MySQL Workbench nặng máy).

> [!NOTE]
> **Phương án cho máy không cài Docker**: Chạy Backend với profile `h2` (`mvn spring-boot:run -Dspring-boot.run.profiles=h2`). Hệ thống dùng DB H2 trong bộ nhớ, tự tạo đủ 16 bảng + dữ liệu mẫu và có sẵn giao diện xem DB tại `http://localhost:8080/h2-console`.

### 4.2. Backend — Spring Boot Live Reload (Terminal 1)

1. Thêm dependency `spring-boot-devtools` trong `pom.xml` (để Spring Boot tự động reload trong ~1–2 giây khi file `.class` thay đổi).
2. Cấu hình trong IDE:
   - **IntelliJ IDEA**: Bật `Settings -> Build, Execution, Deployment -> Compiler -> Build project automatically` và `Advanced Settings -> Allow auto-make to start even if developed application is currently running`.
   - **VS Code**: Cài **Extension Pack for Java** + **Spring Boot Extension Pack** (tự động recompile khi bấm `Ctrl + S`).
3. Chạy Backend:
   ```powershell
   cd backend
   mvn spring-boot:run
   ```
4. **Test API trực tiếp ngay khi đang code Backend**: Mở **Swagger UI** tại `http://localhost:8080/swagger-ui.html` (đã tích hợp sẵn nút *Authorize* nhập JWT).

### 4.3. Frontend — React + Vite Instant HMR (Terminal 2)

1. Cấu hình `frontend/vite.config.ts` để **proxy toàn bộ `/api` sang Backend** (triệt tiêu lỗi CORS khi dev):
   ```ts
   export default defineConfig({
     plugins: [react()],
     server: {
       port: 5173,
       proxy: {
         '/api': {
           target: 'http://localhost:8080',
           changeOrigin: true,
         },
       },
     },
   });
   ```
2. Chạy Frontend:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Mở trình duyệt tại `http://localhost:5173`. Mỗi khi bạn sửa JSX/TailwindCSS và bấm `Ctrl + S`, **Vite HMR** cập nhật giao diện trong **< 100ms** mà không làm tải lại trang hay mất dữ liệu đang nhập trong form!

### 4.4. Quy trình vừa code vừa xem lý tưởng trên màn hình
- **Nửa trái màn hình**: IDE (VS Code / IntelliJ) mở code `backend` & `frontend`.
- **Nửa phải màn hình**: Trình duyệt mở 3 tab:
  1. `http://localhost:5173` (Ứng dụng web — tự reload khi sửa FE)
  2. `http://localhost:8080/swagger-ui.html` (Test nhanh API vừa viết)
  3. `http://localhost:8025` (Mailpit — kiểm tra email thông báo bắn ra theo thời gian thực)

---

## 5. Bước Tiếp Theo: Thiết Kế Giao Diện (23 Màn Hình Presentation)

Sau khi bạn xem và chốt xong 4 phần trên (Kiến trúc, Chia việc 5 thành viên, Quy trình Git, Cách chạy Live Reload), chúng ta sẽ chuyển sang **Bước 5 — Thiết kế giao diện**.

Mình đề xuất 2 lựa chọn để làm Bước 5 thật hiệu quả:
- **Lựa chọn A (Nhanh, dùng được luôn để code)**: Xây dựng **Design System & Bản thiết kế giao diện tương tác (Interactive Prototype / Wireframe đầy đủ bằng React + TailwindCSS)** cho các màn hình trọng tâm của cả 5 vai trò (Trang chủ/Chiến dịch, Quyên góp + Mock Gateway, Tình nguyện viên, Người thụ hưởng, Dashboard Quản trị & Kế toán), sau đó gắn thẳng vào khung Frontend của project để nhóm chỉ việc nối API!
- **Lựa chọn B (Bản đặc tả UI/UX chi tiết trước)**: Thiết kế tài liệu UI/UX Spec chi tiết (bảng màu, typography, sitemap 5 vai trò, wireframe bố cục + danh sách trường dữ liệu & nút bấm cho đủ **23 Forms** trong `Identify Design Elements.docx`) trước khi dựng khung code.
