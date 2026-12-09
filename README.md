# Hệ Thống Hỗ Trợ Hoạt Động Từ Thiện (OOAD — Nhóm 5)

Ứng dụng web kết nối **Nhà hảo tâm**, **Tình nguyện viên**, **Người thụ hưởng**, **Quản trị viên** và **Nhân viên kế toán**, thiết kế bám sát tài liệu `Assignment 03` và Design System trong `design-system/charity-support-system/MASTER.md`.

## Chạy nhanh giao diện Frontend (Vừa sửa vừa xem — Hot Reload)

```powershell
cd c:\OOAD\charity-support-system\frontend
npm install
npm run dev
```

Mở trình duyệt tại **`http://localhost:5173`**:
- Thanh **Chế độ Xem nhanh 5 Vai trò (RBAC Demo)** trên cùng cho phép chuyển ngay giữa 5 vai trò (*Nhà hảo tâm, Tình nguyện viên, Người thụ hưởng, Quản trị viên, Nhân viên kế toán*) để trải nghiệm đủ **23 Forms Presentation**.
- Mọi thao tác đều tương tác thực tế: Quyên góp qua Mock Payment Gateway -> tổng tiền chiến dịch tự tăng -> Admin duyệt đơn TNV / hồ sơ hỗ trợ -> chuông Thông báo tự cập nhật -> Kế toán tổng hợp thu-chi, xem biểu đồ Recharts và xuất file CSV.
- Khi có Backend Spring Boot chạy ở `http://localhost:8080`, Vite tự động proxy mọi `/api/**` sang Backend (cấu hình trong `frontend/vite.config.ts`).

## Ánh xạ 23 Presentation Forms (`Identify Design Elements.docx`)

| Phân hệ (`frontend/src/features/`) | Các Form đã cài đặt | Use Cases |
| :--- | :--- | :--- |
| `auth/` | `SignInForm`, `SignUpForm`, `ForgotPasswordForm` | 2.1, 2.2, 2.3 |
| `campaigns/` | `CampaignListForm`, `CampaignSearchForm`, `CampaignDetailForm` | 2.4 |
| `donor/` | `DonationForm`, `DonationPaymentForm`, `DonationHistoryForm`, `DonationDetailForm` | 2.5, 2.6, 2.18 |
| `volunteer/` | `VolunteerRegistrationForm`, `RegisteredCampaignListForm`, `ParticipationHistoryForm` | 2.7, 2.8, 2.9 |
| `beneficiary/` | `SupportRequestForm`, `SupportRequestListForm`, `SupportHistoryForm` | 2.10, 2.11, 2.12 |
| `admin/` | `UserManagementForm`, `UserEditForm`, `CampaignManagementForm`, `CampaignEditorForm`, `VolunteerReviewForm`, `SupportReviewForm` | 2.13, 2.14, 2.15, 2.16, 2.19 |
| `accountant/` | `FinancialReportForm` | 2.17, 2.20 |
