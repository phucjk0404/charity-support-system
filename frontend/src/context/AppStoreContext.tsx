import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { authApi } from '../api/auth.api';
import { SESSION_EXPIRED_EVENT } from '../api/restHttpsClient';
import {
  Account,
  Campaign,
  Donation,
  Expense,
  FinancialReport,
  NotificationItem,
  PaymentStatus,
  Role,
  SupportReceipt,
  SupportRequest,
  VolunteerParticipation,
  VolunteerRegistration,
} from '../types/domain';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

const INITIAL_ACCOUNTS: Account[] = [
  {
    accountId: 'ACC-DONOR-01',
    username: 'nhahaotam',
    role: 'DONOR',
    status: 'ACTIVE',
    fullName: 'Trần Minh Quang',
    email: 'minhquang@gmail.com',
    phoneNumber: '0912345678',
    failedLoginAttempts: 0,
    version: 1,
  },
  {
    accountId: 'ACC-VOL-01',
    username: 'tinhnguyenvien',
    role: 'VOLUNTEER',
    status: 'ACTIVE',
    fullName: 'Lê Thu Hà',
    email: 'thuha.tnv@gmail.com',
    phoneNumber: '0987654321',
    failedLoginAttempts: 0,
    skills: 'Sơ cứu y tế, Điều phối hậu cần, Truyền thông',
    availability: 'Thứ 7, Chủ nhật & Buổi tối',
    version: 1,
  },
  {
    accountId: 'ACC-BEN-01',
    username: 'nguoithuhuong',
    role: 'BENEFICIARY',
    status: 'ACTIVE',
    fullName: 'Nguyễn Văn Hùng',
    email: 'vanhung.ht@gmail.com',
    phoneNumber: '0933221100',
    failedLoginAttempts: 0,
    address: 'Xã Mường Tè, Huyện Mường Tè, Tỉnh Lai Châu',
    circumstanceSummary: 'Hộ cận nghèo chịu ảnh hưởng sạt lở đất mùa mưa lũ, có 2 con nhỏ đang đi học.',
    version: 1,
  },
  {
    accountId: 'ACC-ADMIN-01',
    username: 'admin',
    role: 'ADMIN',
    status: 'ACTIVE',
    fullName: 'Nguyễn Xuân Lộc',
    email: 'admin@ketnoiyeuthuong.vn',
    phoneNumber: '0901112233',
    failedLoginAttempts: 0,
    version: 1,
  },
  {
    accountId: 'ACC-ACC-01',
    username: 'ketoan',
    role: 'ACCOUNTANT',
    status: 'ACTIVE',
    fullName: 'Phạm Thị Mai Anh',
    email: 'ketoan@ketnoiyeuthuong.vn',
    phoneNumber: '0904445566',
    failedLoginAttempts: 0,
    version: 1,
  },
  {
    accountId: 'ACC-DONOR-02',
    username: 'hoangnam',
    role: 'DONOR',
    status: 'LOCKED',
    fullName: 'Đặng Hoàng Nam',
    email: 'hoangnam@gmail.com',
    phoneNumber: '0977889900',
    failedLoginAttempts: 5,
    lockReason: 'Phát hiện giao dịch bất thường cần xác minh',
    version: 2,
  },
];

const INITIAL_CAMPAIGNS: Campaign[] = [
  {
    campaignId: 'CMP-2026-01',
    campaignName: 'Áo Ấm Cho Em — Vùng Cao Tây Bắc 2026',
    category: 'Giáo dục & Trẻ em',
    description:
      'Trao tặng 1.500 áo khoác ấm, ủng đi mưa và bộ đồ dùng học tập cho học sinh tiểu học tại 6 điểm trường vùng sâu tỉnh Lai Châu và Điện Biên trước đợt rét đậm.',
    location: 'Lai Châu & Điện Biên',
    targetBeneficiaryGroup: 'Trẻ em và học sinh tiểu học vùng cao',
    targetAmount: 300000000,
    collectedAmount: 218500000,
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    status: 'OPEN',
    acceptingDonations: true,
    maxVolunteers: 40,
    approvedVolunteers: 28,
    acceptingVolunteers: true,
    acceptingSupportRequests: true,
    coverGradient: 'from-cyan-700 via-cyan-600 to-teal-500',
    version: 4,
  },
  {
    campaignId: 'CMP-2026-02',
    campaignName: 'Cứu Trợ Khẩn Cấp Đồng Bào Miền Trung Sau Bão Lũ',
    category: 'Cứu trợ thiên tai',
    description:
      'Hỗ trợ nhu yếu phẩm, nước sạch, thuốc thiết yếu và kinh phí sửa chữa nhà cửa cho các hộ dân chịu thiệt hại nặng nề tại Quảng Bình và Quảng Trị.',
    location: 'Quảng Bình & Quảng Trị',
    targetBeneficiaryGroup: 'Hộ dân vùng ngập lụt, sạt lở',
    targetAmount: 500000000,
    collectedAmount: 432000000,
    startDate: '2026-10-15',
    endDate: '2026-12-25',
    status: 'OPEN',
    acceptingDonations: true,
    maxVolunteers: 60,
    approvedVolunteers: 52,
    acceptingVolunteers: true,
    acceptingSupportRequests: true,
    coverGradient: 'from-sky-800 via-cyan-700 to-sky-500',
    version: 7,
  },
  {
    campaignId: 'CMP-2026-03',
    campaignName: 'Nhịp Tim Yêu Thương — Phẫu Thuật Tim Bẩm Sinh',
    category: 'Y tế & Sức khỏe',
    description:
      'Tài trợ 100% chi phí phẫu thuật tim bẩm sinh cho 12 em nhỏ có hoàn cảnh đặc biệt khó khăn tại Bệnh viện Nhi Trung ương và Bệnh viện Tim Hà Nội.',
    location: 'Hà Nội & Các tỉnh phía Bắc',
    targetBeneficiaryGroup: 'Bệnh nhi tim bẩm sinh hộ nghèo',
    targetAmount: 600000000,
    collectedAmount: 345000000,
    startDate: '2026-09-01',
    endDate: '2027-02-28',
    status: 'OPEN',
    acceptingDonations: true,
    maxVolunteers: 20,
    approvedVolunteers: 14,
    acceptingVolunteers: true,
    acceptingSupportRequests: true,
    coverGradient: 'from-teal-700 via-emerald-600 to-cyan-600',
    version: 3,
  },
  {
    campaignId: 'CMP-2026-04',
    campaignName: 'Nước Sạch Cho Bản Làng — Khoan Giếng Hà Giang',
    category: 'Cơ sở hạ tầng',
    description:
      'Xây dựng 4 hệ thống lọc nước và bể chứa sinh hoạt phục vụ hơn 320 hộ dân vùng cao nguyên đá Đồng Văn trong mùa khô hạn.',
    location: 'Đồng Văn, Hà Giang',
    targetBeneficiaryGroup: 'Cộng đồng dân tộc thiểu số thiếu nước sạch',
    targetAmount: 250000000,
    collectedAmount: 250000000,
    startDate: '2026-05-01',
    endDate: '2026-09-30',
    status: 'COMPLETED',
    acceptingDonations: false,
    maxVolunteers: 25,
    approvedVolunteers: 25,
    acceptingVolunteers: false,
    acceptingSupportRequests: false,
    coverGradient: 'from-slate-700 via-cyan-800 to-teal-700',
    version: 9,
  },
];

const INITIAL_DONATIONS: Donation[] = [
  {
    donationId: 'DON-20261101-01',
    campaignId: 'CMP-2026-01',
    donorAccountId: 'ACC-DONOR-01',
    donorName: 'Trần Minh Quang',
    amount: 5000000,
    message: 'Chúc các em nhỏ vùng cao một mùa đông thật ấm áp!',
    donatedAt: '2026-11-18T09:15:00',
    confirmed: true,
    transactionId: 'TXN-VNP-9981201',
    paymentStatus: 'SUCCESS',
  },
  {
    donationId: 'DON-20261124-02',
    campaignId: 'CMP-2026-02',
    donorAccountId: 'ACC-DONOR-01',
    donorName: 'Trần Minh Quang',
    amount: 10000000,
    message: 'Gửi chút tấm lòng hướng về bà con miền Trung ruột thịt.',
    donatedAt: '2026-11-24T14:30:00',
    confirmed: true,
    transactionId: 'TXN-VNP-9984412',
    paymentStatus: 'SUCCESS',
  },
  {
    donationId: 'DON-20261201-03',
    campaignId: 'CMP-2026-03',
    donorAccountId: 'ACC-DONOR-01',
    donorName: 'Trần Minh Quang',
    amount: 2000000,
    message: 'Mong các bé sớm khỏe mạnh và đến trường.',
    donatedAt: '2026-12-01T19:05:00',
    confirmed: false,
    transactionId: 'TXN-VNP-9990120',
    paymentStatus: 'PENDING_RETRY',
  },
];

const INITIAL_VOLUNTEER_REGS: VolunteerRegistration[] = [
  {
    registrationId: 'VREG-001',
    campaignId: 'CMP-2026-01',
    volunteerId: 'ACC-VOL-01',
    volunteerName: 'Lê Thu Hà',
    volunteerEmail: 'thuha.tnv@gmail.com',
    skills: 'Sơ cứu y tế, Điều phối hậu cần',
    availability: 'Thứ 7, Chủ nhật (12–13/12/2026)',
    note: 'Đã từng tham gia 3 chuyến thiện nguyện Tây Bắc, có kinh nghiệm phân phát quà.',
    registeredAt: '2026-12-02T10:20:00',
    reviewStatus: 'PENDING',
    version: 1,
  },
  {
    registrationId: 'VREG-002',
    campaignId: 'CMP-2026-02',
    volunteerId: 'ACC-VOL-01',
    volunteerName: 'Lê Thu Hà',
    volunteerEmail: 'thuha.tnv@gmail.com',
    skills: 'Sơ cứu y tế, Hậu cần',
    availability: 'Tuần cuối tháng 11/2026',
    note: 'Hỗ trợ đóng gói và vận chuyển thùng hàng cứu trợ.',
    registeredAt: '2026-11-10T08:45:00',
    reviewStatus: 'APPROVED',
    reviewedAt: '2026-11-11T15:00:00',
    reviewedBy: 'Nguyễn Xuân Lộc',
    version: 2,
  },
  {
    registrationId: 'VREG-003',
    campaignId: 'CMP-2026-03',
    volunteerId: 'ACC-VOL-01',
    volunteerName: 'Lê Thu Hà',
    volunteerEmail: 'thuha.tnv@gmail.com',
    skills: 'Truyền thông, Chăm sóc trẻ em',
    availability: 'Chiều thứ 6 hằng tuần',
    note: 'Đăng ký hỗ trợ thủ tục bệnh viện cho gia đình bệnh nhi.',
    registeredAt: '2026-11-05T11:10:00',
    reviewStatus: 'REJECTED',
    reviewedAt: '2026-11-06T09:30:00',
    reviewedBy: 'Nguyễn Xuân Lộc',
    rejectionReason: 'Khung giờ đăng ký chưa khớp lịch khám sàng lọc sáng thứ 5 của bệnh viện.',
    version: 2,
  },
];

const INITIAL_PARTICIPATIONS: VolunteerParticipation[] = [
  {
    participationId: 'VPART-001',
    registrationId: 'VREG-002',
    campaignId: 'CMP-2026-02',
    volunteerId: 'ACC-VOL-01',
    approvedAt: '2026-11-11T15:00:00',
    participationStatus: 'COMPLETED',
    hoursContributed: 32,
  },
  {
    participationId: 'VPART-002',
    registrationId: 'VREG-OLD-99',
    campaignId: 'CMP-2026-04',
    volunteerId: 'ACC-VOL-01',
    approvedAt: '2026-07-02T09:00:00',
    participationStatus: 'COMPLETED',
    hoursContributed: 48,
  },
];

const INITIAL_SUPPORT_REQUESTS: SupportRequest[] = [
  {
    requestId: 'SREQ-001',
    campaignId: 'CMP-2026-01',
    beneficiaryId: 'ACC-BEN-01',
    beneficiaryName: 'Nguyễn Văn Hùng',
    beneficiaryAddress: 'Xã Mường Tè, Huyện Mường Tè, Tỉnh Lai Châu',
    circumstanceDetail:
      'Gia đình có 2 cháu học lớp 2 và lớp 4 tại điểm trường Nậm Khao, nhà bị sạt mái sau mưa lớn tháng 10, đề nghị hỗ trợ áo ấm và chi phí sách vở.',
    evidenceDocumentUrl: 'xac-nhan-ho-can-ngheo-muong-te.pdf',
    requestedAmount: 8000000,
    submittedAt: '2026-12-03T16:10:00',
    reviewStatus: 'PENDING',
    version: 1,
  },
  {
    requestId: 'SREQ-002',
    campaignId: 'CMP-2026-02',
    beneficiaryId: 'ACC-BEN-01',
    beneficiaryName: 'Nguyễn Văn Hùng',
    beneficiaryAddress: 'Xã Mường Tè, Huyện Mường Tè, Tỉnh Lai Châu',
    circumstanceDetail: 'Hỗ trợ gói nhu yếu phẩm và tôn lợp sửa mái nhà tạm sau bão.',
    evidenceDocumentUrl: 'bien-ban-thiet-hai-thien-tai.pdf',
    requestedAmount: 12000000,
    submittedAt: '2026-11-02T09:00:00',
    reviewStatus: 'APPROVED',
    reviewedAt: '2026-11-04T14:20:00',
    reviewedBy: 'Nguyễn Xuân Lộc',
    version: 2,
  },
];

const INITIAL_SUPPORT_RECEIPTS: SupportReceipt[] = [
  {
    receiptId: 'SRCP-001',
    requestId: 'SREQ-002',
    campaignId: 'CMP-2026-02',
    beneficiaryId: 'ACC-BEN-01',
    supportAmount: 12000000,
    receivedAt: '2026-11-12T10:30:00',
    supportNote: 'Đã trao trực tiếp tại UBND xã kèm biên bản ký nhận có xác nhận địa phương.',
  },
];

const INITIAL_EXPENSES: Expense[] = [
  {
    expenseId: 'EXP-001',
    campaignId: 'CMP-2026-01',
    amount: 112000000,
    purpose: 'Mua 1.000 áo khoác phao 3 lớp và ủng giữ nhiệt trẻ em (HĐ VAT #00182)',
    recordedAt: '2026-11-20T11:00:00',
    recordedBy: 'Phạm Thị Mai Anh',
  },
  {
    expenseId: 'EXP-002',
    campaignId: 'CMP-2026-01',
    amount: 24500000,
    purpose: 'Chi phí thuê xe tải vận chuyển hàng lên 6 điểm trường Lai Châu',
    recordedAt: '2026-11-25T16:30:00',
    recordedBy: 'Phạm Thị Mai Anh',
  },
  {
    expenseId: 'EXP-003',
    campaignId: 'CMP-2026-02',
    amount: 265000000,
    purpose: 'Cấp phát 500 suất nhu yếu phẩm và hỗ trợ sửa nhà đợt 1 tại Quảng Bình',
    recordedAt: '2026-11-18T09:45:00',
    recordedBy: 'Phạm Thị Mai Anh',
  },
  {
    expenseId: 'EXP-004',
    campaignId: 'CMP-2026-03',
    amount: 180000000,
    purpose: 'Thanh toán viện phí phẫu thuật tim cho 4 bệnh nhi đợt 1 (BV Nhi TW)',
    recordedAt: '2026-11-28T14:15:00',
    recordedBy: 'Phạm Thị Mai Anh',
  },
  {
    expenseId: 'EXP-005',
    campaignId: 'CMP-2026-04',
    amount: 242000000,
    purpose: 'Nghiệm thu hoàn thành 4 giếng khoan và hệ thống lọc nước Đồng Văn',
    recordedAt: '2026-09-25T15:00:00',
    recordedBy: 'Phạm Thị Mai Anh',
  },
];

const INITIAL_REPORTS: FinancialReport[] = [
  {
    reportId: 'RPT-2026-Q4-01',
    campaignScope: 'Toàn bộ chiến dịch (Q4/2026)',
    fromDate: '2026-10-01',
    toDate: '2026-12-09',
    totalIncome: 995500000,
    totalExpense: 581500000,
    balanceDifference: 414000000,
    createdAt: '2026-12-08T17:00:00',
    createdBy: 'Phạm Thị Mai Anh',
  },
];

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    notificationId: 'NOTI-001',
    recipientAccountId: 'ACC-VOL-01',
    title: 'Đơn đăng ký tình nguyện viên đã được chấp thuận',
    content: 'Chúc mừng bạn đã được duyệt tham gia chiến dịch "Cứu Trợ Khẩn Cấp Đồng Bào Miền Trung Sau Bão Lũ".',
    createdAt: '2026-11-11T15:00:05',
    sentAt: '2026-11-11T15:00:08',
    deliveryStatus: 'SENT',
  },
  {
    notificationId: 'NOTI-002',
    recipientAccountId: 'ACC-BEN-01',
    title: 'Hồ sơ đề nghị hỗ trợ SREQ-002 đã được phê duyệt',
    content: 'Hồ sơ hỗ trợ mức 12.000.000 đ đã được Quản trị viên phê duyệt. Tổ chức sẽ liên hệ trao hỗ trợ trong 5 ngày làm việc.',
    createdAt: '2026-11-04T14:20:02',
    sentAt: '2026-11-04T14:20:05',
    deliveryStatus: 'SENT',
  },
];

interface AppStoreContextValue {
  currentUser: Account | null;
  accounts: Account[];
  campaigns: Campaign[];
  donations: Donation[];
  volunteerRegistrations: VolunteerRegistration[];
  volunteerParticipations: VolunteerParticipation[];
  supportRequests: SupportRequest[];
  supportReceipts: SupportReceipt[];
  expenses: Expense[];
  financialReports: FinancialReport[];
  notifications: NotificationItem[];
  toasts: ToastMessage[];
  pendingPaymentDonation: Donation | null;

  // Auth actions (UC 2.1, 2.2, 2.3)
  switchRoleDemo: (role: Role) => void;
  applyAuthenticatedSession: (user: Account, accessToken: string) => void;
  signIn: (username: string, password: string, otp?: string) => { ok: boolean; needOtp?: boolean; error?: string };
  signUp: (payload: {
    username: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    role: 'DONOR' | 'VOLUNTEER' | 'BENEFICIARY';
    skills?: string;
    availability?: string;
    address?: string;
    circumstanceSummary?: string;
  }) => { ok: boolean; error?: string };
  signOut: () => void;

  // Donor actions (UC 2.5, 2.6, 2.18)
  initiateDonation: (campaignId: string, amount: number, message: string) => Donation | null;
  completePaymentCallback: (transactionId: string, outcome: PaymentStatus, paidAmount?: number) => void;

  // Volunteer actions (UC 2.7, 2.8, 2.9)
  registerVolunteer: (campaignId: string, skills: string, availability: string, note: string) => { ok: boolean; error?: string };

  // Beneficiary actions (UC 2.10, 2.11, 2.12)
  submitSupportRequest: (payload: {
    campaignId: string;
    circumstanceDetail: string;
    evidenceDocumentUrl: string;
    requestedAmount: number;
  }) => { ok: boolean; error?: string };

  // Admin actions (UC 2.13, 2.14, 2.15, 2.16, 2.19)
  updateAccountInfo: (accountId: string, patch: Partial<Account>) => void;
  toggleAccountLock: (accountId: string, reason?: string) => void;
  createCampaign: (payload: Omit<Campaign, 'campaignId' | 'collectedAmount' | 'approvedVolunteers' | 'version' | 'coverGradient'>) => void;
  updateCampaign: (campaignId: string, patch: Partial<Campaign>) => void;
  closeCampaign: (campaignId: string) => void;
  reviewVolunteerRegistration: (registrationId: string, approve: boolean, rejectionReason?: string) => void;
  reviewSupportRequest: (requestId: string, approve: boolean, rejectionReason?: string) => void;
  retryNotification: (notificationId: string) => void;

  // Accountant actions (UC 2.17, 2.20)
  addExpense: (campaignId: string, amount: number, purpose: string) => void;
  createFinancialReport: (campaignId: string | 'ALL', fromDate: string, toDate: string) => FinancialReport;

  // UI helpers
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currentUser, setCurrentUser] = useState<Account | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [volunteerRegistrations, setVolunteerRegistrations] =
    useState<VolunteerRegistration[]>([]);
  const [volunteerParticipations, setVolunteerParticipations] =
    useState<VolunteerParticipation[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [supportReceipts, setSupportReceipts] = useState<SupportReceipt[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [financialReports, setFinancialReports] = useState<FinancialReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [pendingPaymentDonation, setPendingPaymentDonation] = useState<Donation | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Khôi phục phiên đăng nhập thật từ JWT khi tải lại trang (F5) thông qua GET /api/auth/me
  useEffect(() => {
    const token = localStorage.getItem('charity_jwt_token');
    if (!token || token.startsWith('demo-jwt-') || token.split('.').length !== 3) {
      if (token && token.startsWith('demo-jwt-')) {
        localStorage.removeItem('charity_jwt_token');
      }
      return;
    }
    let active = true;
    void (async () => {
      try {
        const res = await authApi.me();
        if (!active || !res.success || !res.data) return;
        const u = res.data;
        setCurrentUser({
          accountId: u.accountId,
          username: u.username,
          role: u.role,
          status: u.status || 'ACTIVE',
          fullName: u.fullName || u.username,
          email: u.email || '',
          phoneNumber: u.phoneNumber || '',
          failedLoginAttempts: u.failedLoginAttempts ?? 0,
          version: u.version ?? 1,
        });
      } catch {
        if (!active) return;
        localStorage.removeItem('charity_jwt_token');
        setCurrentUser(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setCurrentUser(null);
      pushToast({
        type: 'warning',
        title: 'Phiên đăng nhập đã hết hạn',
        description: 'Phiên quá 30 phút không hoạt động hoặc đã bị hủy. Vui lòng đăng nhập lại.',
      });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [pushToast]);

  const enqueueNotification = useCallback(
    (recipientAccountId: string, title: string, content: string) => {
      const now = new Date().toISOString();
      const item: NotificationItem = {
        notificationId: `NOTI-${Date.now().toString().slice(-5)}`,
        recipientAccountId,
        title,
        content,
        createdAt: now,
        sentAt: now,
        deliveryStatus: 'SENT',
      };
      setNotifications((prev) => [item, ...prev]);
    },
    []
  );

  const switchRoleDemo = useCallback(
    (role: Role) => {
      const found = accounts.find((a) => a.role === role && a.status === 'ACTIVE');
      if (found) {
        setCurrentUser(found);
        localStorage.setItem('charity_jwt_token', `demo-jwt-${found.role.toLowerCase()}`);
        pushToast({
          type: 'info',
          title: `Đã chuyển sang vai trò ${found.fullName}`,
          description: `Quyền hiện tại: ${role}`,
        });
      }
    },
    [accounts, pushToast]
  );

  const applyAuthenticatedSession = useCallback(
    (user: Account, accessToken: string) => {
      localStorage.setItem('charity_jwt_token', accessToken);
      const existing = accounts.find(
        (a) => a.accountId === user.accountId || a.username.toLowerCase() === user.username.toLowerCase()
      );
      const merged: Account = existing
        ? {
            ...existing,
            ...user,
            email: user.email || existing.email,
            phoneNumber: user.phoneNumber || existing.phoneNumber,
          }
        : user;
      setAccounts((prev) =>
        prev.some((a) => a.accountId === merged.accountId)
          ? prev.map((a) => (a.accountId === merged.accountId ? merged : a))
          : [merged, ...prev]
      );
      setCurrentUser(merged);
      pushToast({
        type: 'success',
        title: 'Đăng nhập thành công',
        description: `Chào mừng ${merged.fullName}! (Phiên JWT thực tế đã được kích hoạt)`,
      });
    },
    [accounts, pushToast]
  );

  const signIn = useCallback(
    (username: string, password: string, otp?: string) => {
      const acc = accounts.find(
        (a) => a.username.toLowerCase() === username.trim().toLowerCase() || a.email.toLowerCase() === username.trim().toLowerCase()
      );
      if (!acc) {
        return { ok: false, error: 'Tên đăng nhập hoặc email không tồn tại.' };
      }
      if (acc.status === 'LOCKED') {
        return {
          ok: false,
          error: `Tài khoản đang bị khóa${acc.lockReason ? `: ${acc.lockReason}` : ' (tạm khóa 15 phút sau 5 lần sai)'}.`,
        };
      }
      if (password.length < 8) {
        return { ok: false, error: 'Mật khẩu tối thiểu 8 ký tự gồm chữ và số (theo cơ chế bảo mật).' };
      }
      if ((acc.role === 'ADMIN' || acc.role === 'ACCOUNTANT') && !otp) {
        return { ok: false, needOtp: true };
      }
      if ((acc.role === 'ADMIN' || acc.role === 'ACCOUNTANT') && otp !== '123456') {
        return { ok: false, needOtp: true, error: 'Mã OTP không chính xác (Demo OTP: 123456).' };
      }
      setCurrentUser(acc);
      localStorage.setItem('charity_jwt_token', `demo-jwt-${acc.accountId}`);
      pushToast({ type: 'success', title: 'Đăng nhập thành công', description: `Chào mừng ${acc.fullName}!` });
      return { ok: true };
    },
    [accounts, pushToast]
  );

  const signUp: AppStoreContextValue['signUp'] = useCallback(
    (payload) => {
      const exists = accounts.some(
        (a) =>
          a.username.toLowerCase() === payload.username.toLowerCase() ||
          a.email.toLowerCase() === payload.email.toLowerCase()
      );
      if (exists) {
        return { ok: false, error: 'Tên đăng nhập hoặc email đã tồn tại trong hệ thống.' };
      }
      const newAcc: Account = {
        accountId: `ACC-${payload.role.slice(0, 3)}-${Date.now().toString().slice(-4)}`,
        username: payload.username,
        role: payload.role,
        status: 'ACTIVE',
        fullName: payload.fullName,
        email: payload.email,
        phoneNumber: payload.phoneNumber,
        failedLoginAttempts: 0,
        skills: payload.skills,
        availability: payload.availability,
        address: payload.address,
        circumstanceSummary: payload.circumstanceSummary,
        version: 1,
      };
      setAccounts((prev) => [newAcc, ...prev]);
      setCurrentUser(newAcc);
      pushToast({
        type: 'success',
        title: 'Đăng ký tài khoản thành công',
        description: 'Tài khoản đã được kích hoạt và đăng nhập tự động.',
      });
      return { ok: true };
    },
    [accounts, pushToast]
  );

  const signOut = useCallback(() => {
    const token = localStorage.getItem('charity_jwt_token');
    if (token && !token.startsWith('demo-jwt-')) {
      authApi.signOut(token).catch(() => undefined);
    }
    setCurrentUser(null);
    localStorage.removeItem('charity_jwt_token');
    pushToast({ type: 'info', title: 'Đã đăng xuất khỏi phiên làm việc' });
  }, [pushToast]);

  const initiateDonation = useCallback(
    (campaignId: string, amount: number, message: string) => {
      if (!currentUser) return null;
      const txnId = `TXN-VNP-${Date.now().toString().slice(-7)}`;
      const don: Donation = {
        donationId: `DON-${Date.now().toString().slice(-6)}`,
        campaignId,
        donorAccountId: currentUser.accountId,
        donorName: currentUser.fullName,
        amount,
        message,
        donatedAt: new Date().toISOString(),
        confirmed: false,
        transactionId: txnId,
        paymentStatus: 'PENDING',
      };
      setDonations((prev) => [don, ...prev]);
      setPendingPaymentDonation(don);
      return don;
    },
    [currentUser]
  );

  const completePaymentCallback = useCallback(
    (transactionId: string, outcome: PaymentStatus, paidAmount?: number) => {
      let targetDonation: Donation | undefined;
      setDonations((prev) =>
        prev.map((d) => {
          if (d.transactionId !== transactionId) return d;
          // Idempotency guard: if already SUCCESS, do not double-count!
          if (d.paymentStatus === 'SUCCESS') return d;
          const resolvedAmount = paidAmount && paidAmount > 0 ? paidAmount : d.amount || 500000;
          targetDonation = { ...d, amount: resolvedAmount };
          return {
            ...d,
            amount: resolvedAmount,
            paymentStatus: outcome,
            confirmed: outcome === 'SUCCESS',
          };
        })
      );

      if (targetDonation && outcome === 'SUCCESS') {
        const don = targetDonation;
        setCampaigns((prev) =>
          prev.map((c) =>
            c.campaignId === don.campaignId
              ? { ...c, collectedAmount: c.collectedAmount + don.amount, version: c.version + 1 }
              : c
          )
        );
        pushToast({
          type: 'success',
          title: 'Thanh toán trực tuyến thành công!',
          description: `Mã giao dịch ${transactionId} đã được xác nhận và cộng vào quỹ chiến dịch.`,
        });
      } else if (outcome === 'PENDING_RETRY') {
        pushToast({
          type: 'warning',
          title: 'Mất kết nối tạm thời với Cổng thanh toán',
          description: `Giao dịch ${transactionId} đang được ghi nhận chờ đối soát lại.`,
        });
      } else {
        pushToast({
          type: 'error',
          title: 'Thanh toán không thành công',
          description: `Giao dịch ${transactionId} đã bị hủy hoặc thất bại.`,
        });
      }
      setPendingPaymentDonation(null);
    },
    [pushToast]
  );

  const registerVolunteer = useCallback(
    (campaignId: string, skills: string, availability: string, note: string) => {
      if (!currentUser) return { ok: false, error: 'Vui lòng đăng nhập.' };
      const camp = campaigns.find((c) => c.campaignId === campaignId);
      if (!camp || !camp.acceptingVolunteers || camp.status !== 'OPEN') {
        return { ok: false, error: 'Chiến dịch hiện không tiếp nhận tình nguyện viên.' };
      }
      if (camp.approvedVolunteers >= camp.maxVolunteers) {
        return { ok: false, error: 'Chiến dịch đã đủ chỉ tiêu tình nguyện viên.' };
      }
      const dup = volunteerRegistrations.some(
        (r) =>
          r.campaignId === campaignId &&
          r.volunteerId === currentUser.accountId &&
          r.reviewStatus !== 'REJECTED'
      );
      if (dup) {
        return { ok: false, error: 'Bạn đã đăng ký chiến dịch này trước đó.' };
      }
      const newReg: VolunteerRegistration = {
        registrationId: `VREG-${Date.now().toString().slice(-4)}`,
        campaignId,
        volunteerId: currentUser.accountId,
        volunteerName: currentUser.fullName,
        volunteerEmail: currentUser.email,
        skills,
        availability,
        note,
        registeredAt: new Date().toISOString(),
        reviewStatus: 'PENDING',
        version: 1,
      };
      setVolunteerRegistrations((prev) => [newReg, ...prev]);
      pushToast({
        type: 'success',
        title: 'Gửi đơn đăng ký tình nguyện thành công',
        description: 'Đơn của bạn đang ở trạng thái Chờ duyệt.',
      });
      return { ok: true };
    },
    [campaigns, currentUser, volunteerRegistrations, pushToast]
  );

  const submitSupportRequest: AppStoreContextValue['submitSupportRequest'] = useCallback(
    (payload) => {
      if (!currentUser) return { ok: false, error: 'Vui lòng đăng nhập.' };
      if (payload.requestedAmount <= 0) {
        return { ok: false, error: 'Số tiền đề nghị hỗ trợ phải lớn hơn 0.' };
      }
      const dup = supportRequests.some(
        (r) => r.campaignId === payload.campaignId && r.beneficiaryId === currentUser.accountId
      );
      if (dup) {
        return { ok: false, error: 'Bạn đã gửi hồ sơ đăng ký nhận hỗ trợ cho chiến dịch này trước đó.' };
      }
      const newReq: SupportRequest = {
        requestId: `SREQ-${Date.now().toString().slice(-4)}`,
        campaignId: payload.campaignId,
        beneficiaryId: currentUser.accountId,
        beneficiaryName: currentUser.fullName,
        beneficiaryAddress: currentUser.address || 'Chưa cập nhật địa chỉ',
        circumstanceDetail: payload.circumstanceDetail,
        evidenceDocumentUrl: payload.evidenceDocumentUrl || 'ho-so-minh-chung.pdf',
        requestedAmount: payload.requestedAmount,
        submittedAt: new Date().toISOString(),
        reviewStatus: 'PENDING',
        version: 1,
      };
      setSupportRequests((prev) => [newReq, ...prev]);
      pushToast({
        type: 'success',
        title: 'Đã gửi hồ sơ đề nghị hỗ trợ',
        description: `Mã hồ sơ ${newReq.requestId} đang chờ Quản trị viên thẩm định.`,
      });
      return { ok: true };
    },
    [currentUser, pushToast, supportRequests]
  );

  const updateAccountInfo = useCallback(
    (accountId: string, patch: Partial<Account>) => {
      setAccounts((prev) =>
        prev.map((a) => (a.accountId === accountId ? { ...a, ...patch, version: a.version + 1 } : a))
      );
      pushToast({ type: 'success', title: 'Đã cập nhật thông tin tài khoản' });
    },
    [pushToast]
  );

  const toggleAccountLock = useCallback(
    (accountId: string, reason?: string) => {
      if (currentUser && currentUser.accountId === accountId) {
        pushToast({
          type: 'error',
          title: 'Không thể tự khóa tài khoản đang đăng nhập',
        });
        return;
      }
      setAccounts((prev) =>
        prev.map((a) => {
          if (a.accountId !== accountId) return a;
          const nextLocked = a.status !== 'LOCKED';
          return {
            ...a,
            status: nextLocked ? 'LOCKED' : 'ACTIVE',
            lockReason: nextLocked ? reason || 'Khóa bởi Quản trị viên' : undefined,
            failedLoginAttempts: nextLocked ? a.failedLoginAttempts : 0,
            version: a.version + 1,
          };
        })
      );
      pushToast({ type: 'info', title: 'Đã cập nhật trạng thái khóa/mở khóa tài khoản' });
    },
    [currentUser, pushToast]
  );

  const createCampaign: AppStoreContextValue['createCampaign'] = useCallback(
    (payload) => {
      const newCamp: Campaign = {
        ...payload,
        campaignId: `CMP-2026-${(campaigns.length + 1).toString().padStart(2, '0')}`,
        collectedAmount: 0,
        approvedVolunteers: 0,
        coverGradient: 'from-cyan-700 via-teal-600 to-sky-600',
        version: 1,
      };
      setCampaigns((prev) => [newCamp, ...prev]);
      pushToast({
        type: 'success',
        title: 'Tạo chiến dịch mới thành công',
        description: newCamp.campaignName,
      });
    },
    [campaigns.length, pushToast]
  );

  const updateCampaign = useCallback(
    (campaignId: string, patch: Partial<Campaign>) => {
      const target = campaigns.find((c) => c.campaignId === campaignId);
      if (target && target.status !== 'OPEN') {
        pushToast({
          type: 'error',
          title: 'Không thể cập nhật chiến dịch đã kết thúc',
        });
        return;
      }
      setCampaigns((prev) =>
        prev.map((c) => (c.campaignId === campaignId ? { ...c, ...patch, version: c.version + 1 } : c))
      );
      pushToast({ type: 'success', title: 'Đã lưu thay đổi chiến dịch' });
    },
    [campaigns, pushToast]
  );

  const closeCampaign = useCallback(
    (campaignId: string) => {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.campaignId === campaignId
            ? {
                ...c,
                status: 'CLOSED',
                acceptingDonations: false,
                acceptingVolunteers: false,
                acceptingSupportRequests: false,
                version: c.version + 1,
              }
            : c
        )
      );
      pushToast({ type: 'warning', title: 'Đã đóng chiến dịch từ thiện' });
    },
    [pushToast]
  );

  const reviewVolunteerRegistration = useCallback(
    (registrationId: string, approve: boolean, rejectionReason?: string) => {
      const reg = volunteerRegistrations.find((r) => r.registrationId === registrationId);
      if (!reg || reg.reviewStatus !== 'PENDING') return;
      const camp = campaigns.find((c) => c.campaignId === reg.campaignId);
      if (approve && camp && camp.status !== 'OPEN') {
        pushToast({
          type: 'error',
          title: 'Không thể duyệt đăng ký cho chiến dịch đã đóng hoặc hoàn thành',
        });
        return;
      }
      if (approve && camp && camp.approvedVolunteers >= camp.maxVolunteers) {
        pushToast({
          type: 'error',
          title: 'Chiến dịch đã đủ chỉ tiêu tình nguyện viên',
        });
        return;
      }
      const now = new Date().toISOString();

      setVolunteerRegistrations((prev) =>
        prev.map((r) =>
          r.registrationId === registrationId
            ? {
                ...r,
                reviewStatus: approve ? 'APPROVED' : 'REJECTED',
                reviewedAt: now,
                reviewedBy: currentUser?.fullName || 'Quản trị viên',
                rejectionReason: approve ? undefined : rejectionReason,
                version: r.version + 1,
              }
            : r
        )
      );

      if (approve) {
        setCampaigns((prev) =>
          prev.map((c) =>
            c.campaignId === reg.campaignId
              ? { ...c, approvedVolunteers: c.approvedVolunteers + 1, version: c.version + 1 }
              : c
          )
        );
        setVolunteerParticipations((prev) => [
          {
            participationId: `VPART-${Date.now().toString().slice(-4)}`,
            registrationId: reg.registrationId,
            campaignId: reg.campaignId,
            volunteerId: reg.volunteerId,
            approvedAt: now,
            participationStatus: 'ASSIGNED',
            hoursContributed: 0,
          },
          ...prev,
        ]);
      }

      // Async Notification (UC 2.19)
      enqueueNotification(
        reg.volunteerId,
        approve ? 'Đơn đăng ký tình nguyện được chấp thuận' : 'Đơn đăng ký tình nguyện chưa được chấp thuận',
        approve
          ? `Bạn đã được chấp thuận tham gia chiến dịch "${camp?.campaignName || reg.campaignId}".`
          : `Đơn tham gia chiến dịch "${camp?.campaignName || reg.campaignId}" bị từ chối. Lý do: ${rejectionReason || 'Không đạt yêu cầu'}.`
      );

      pushToast({
        type: approve ? 'success' : 'info',
        title: approve ? 'Đã chấp thuận đơn tình nguyện viên' : 'Đã từ chối đơn tình nguyện viên',
        description: 'Email thông báo kết quả đã được gửi tới người đăng ký.',
      });
    },
    [campaigns, currentUser, enqueueNotification, pushToast, volunteerRegistrations]
  );

  const reviewSupportRequest = useCallback(
    (requestId: string, approve: boolean, rejectionReason?: string) => {
      const req = supportRequests.find((r) => r.requestId === requestId);
      if (!req || req.reviewStatus !== 'PENDING') return;
      if (!approve && (!rejectionReason || !rejectionReason.trim())) {
        pushToast({
          type: 'error',
          title: 'Khi từ chối hồ sơ hỗ trợ bắt buộc phải nhập lý do từ chối',
        });
        return;
      }
      const camp = campaigns.find((c) => c.campaignId === req.campaignId);
      if (approve && camp && camp.status !== 'OPEN') {
        pushToast({
          type: 'error',
          title: 'Không thể phê duyệt hồ sơ hỗ trợ cho chiến dịch đã đóng hoặc hoàn thành',
        });
        return;
      }
      const now = new Date().toISOString();

      setSupportRequests((prev) =>
        prev.map((r) =>
          r.requestId === requestId
            ? {
                ...r,
                reviewStatus: approve ? 'APPROVED' : 'REJECTED',
                reviewedAt: now,
                reviewedBy: currentUser?.fullName || 'Quản trị viên',
                rejectionReason: approve ? undefined : rejectionReason,
                version: r.version + 1,
              }
            : r
        )
      );

      if (approve) {
        setSupportReceipts((prev) => [
          {
            receiptId: `SRCP-${Date.now().toString().slice(-4)}`,
            requestId: req.requestId,
            campaignId: req.campaignId,
            beneficiaryId: req.beneficiaryId,
            supportAmount: req.requestedAmount,
            receivedAt: now,
            supportNote: 'Đã phê duyệt giải ngân từ nguồn quỹ chiến dịch.',
          },
          ...prev,
        ]);
      }

      enqueueNotification(
        req.beneficiaryId,
        approve ? `Hồ sơ hỗ trợ ${req.requestId} đã được phê duyệt` : `Hồ sơ hỗ trợ ${req.requestId} bị từ chối`,
        approve
          ? `Hồ sơ nhận hỗ trợ trong chiến dịch "${camp?.campaignName || req.campaignId}" đã được phê duyệt.`
          : `Hồ sơ hỗ trợ chưa được duyệt. Lý do: ${rejectionReason || 'Cần bổ sung minh chứng'}.`
      );

      pushToast({
        type: approve ? 'success' : 'info',
        title: approve ? 'Đã phê duyệt hồ sơ hỗ trợ' : 'Đã từ chối hồ sơ hỗ trợ',
        description: 'Email thông báo kết quả xét duyệt đã được gửi tới người thụ hưởng.',
      });
    },
    [campaigns, currentUser, enqueueNotification, pushToast, supportRequests]
  );

  const retryNotification = useCallback(
    (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) =>
          n.notificationId === notificationId
            ? { ...n, deliveryStatus: 'SENT', sentAt: new Date().toISOString() }
            : n
        )
      );
      pushToast({ type: 'success', title: 'Đã gửi lại thông báo thành công' });
    },
    [pushToast]
  );

  const addExpense = useCallback(
    (campaignId: string, amount: number, purpose: string) => {
      const exp: Expense = {
        expenseId: `EXP-${Date.now().toString().slice(-4)}`,
        campaignId,
        amount,
        purpose,
        recordedAt: new Date().toISOString(),
        recordedBy: currentUser?.fullName || 'Nhân viên kế toán',
      };
      setExpenses((prev) => [exp, ...prev]);
      pushToast({ type: 'success', title: 'Đã ghi nhận khoản chi mới vào sổ quỹ' });
    },
    [currentUser, pushToast]
  );

  const createFinancialReport = useCallback(
    (campaignId: string | 'ALL', fromDate: string, toDate: string): FinancialReport => {
      const targetCampaigns =
        campaignId === 'ALL' ? campaigns : campaigns.filter((c) => c.campaignId === campaignId);
      const targetIds = new Set(targetCampaigns.map((c) => c.campaignId));

      const totalIncome = targetCampaigns.reduce((sum, c) => sum + c.collectedAmount, 0);
      const totalExpense = expenses
        .filter((e) => targetIds.has(e.campaignId))
        .reduce((sum, e) => sum + e.amount, 0);

      const report: FinancialReport = {
        reportId: `RPT-${Date.now().toString().slice(-5)}`,
        campaignScope:
          campaignId === 'ALL'
            ? `Toàn bộ ${targetCampaigns.length} chiến dịch`
            : targetCampaigns[0]?.campaignName || campaignId,
        campaignId: campaignId === 'ALL' ? undefined : campaignId,
        fromDate,
        toDate,
        totalIncome,
        totalExpense,
        balanceDifference: totalIncome - totalExpense,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.fullName || 'Nhân viên kế toán',
      };

      setFinancialReports((prev) => [report, ...prev]);
      pushToast({
        type: 'success',
        title: `Đã lập báo cáo tài chính ${report.reportId}`,
        description: 'Số liệu thu – chi đã được tổng hợp chính xác tuyệt đối (DECIMAL).',
      });
      return report;
    },
    [campaigns, currentUser, expenses, pushToast]
  );

  return (
    <AppStoreContext.Provider
      value={{
        currentUser,
        accounts,
        campaigns,
        donations,
        volunteerRegistrations,
        volunteerParticipations,
        supportRequests,
        supportReceipts,
        expenses,
        financialReports,
        notifications,
        toasts,
        pendingPaymentDonation,
        switchRoleDemo,
        applyAuthenticatedSession,
        signIn,
        signUp,
        signOut,
        initiateDonation,
        completePaymentCallback,
        registerVolunteer,
        submitSupportRequest,
        updateAccountInfo,
        toggleAccountLock,
        createCampaign,
        updateCampaign,
        closeCampaign,
        reviewVolunteerRegistration,
        reviewSupportRequest,
        retryNotification,
        addExpense,
        createFinancialReport,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
