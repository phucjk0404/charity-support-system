export type Role = 'DONOR' | 'VOLUNTEER' | 'BENEFICIARY' | 'ADMIN' | 'ACCOUNTANT';

export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'PENDING';
export type CampaignStatus = 'OPEN' | 'CLOSED' | 'COMPLETED';
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'PENDING_RETRY';
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type DeliveryStatus = 'SENT' | 'PENDING_RETRY' | 'FAILED';

export interface Account {
  accountId: string;
  username: string;
  role: Role;
  status: AccountStatus;
  fullName: string;
  email: string;
  phoneNumber: string;
  failedLoginAttempts: number;
  lockedUntil?: string | null;
  lockReason?: string;
  version: number;
  // Optional profile extensions (Volunteer / Beneficiary)
  skills?: string;
  availability?: string;
  address?: string;
  circumstanceSummary?: string;
}

export interface Campaign {
  campaignId: string;
  campaignName: string;
  category: string;
  description: string;
  location: string;
  targetBeneficiaryGroup: string;
  targetAmount: number;
  collectedAmount: number;
  startDate: string;
  endDate: string;
  status: CampaignStatus;
  acceptingDonations: boolean;
  maxVolunteers: number;
  approvedVolunteers: number;
  acceptingVolunteers: boolean;
  acceptingSupportRequests: boolean;
  coverGradient: string;
  version: number;
}

export interface PaymentTransaction {
  transactionId: string;
  amount: number;
  paymentStatus: PaymentStatus;
  signature: string;
  createdAt: string;
  updatedAt: string;
}

export interface Donation {
  donationId: string;
  campaignId: string;
  donorAccountId: string;
  donorName: string;
  amount: number;
  message: string;
  donatedAt: string;
  confirmed: boolean;
  transactionId: string;
  paymentStatus: PaymentStatus;
}

export interface VolunteerRegistration {
  registrationId: string;
  campaignId: string;
  volunteerId: string;
  volunteerName: string;
  volunteerEmail: string;
  skills: string;
  availability: string;
  note: string;
  registeredAt: string;
  reviewStatus: ReviewStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  version: number;
}

export interface VolunteerParticipation {
  participationId: string;
  registrationId: string;
  campaignId: string;
  volunteerId: string;
  approvedAt: string;
  participationStatus: 'ASSIGNED' | 'COMPLETED';
  hoursContributed: number;
}

export interface SupportRequest {
  requestId: string;
  campaignId: string;
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryAddress: string;
  circumstanceDetail: string;
  evidenceDocumentUrl: string;
  requestedAmount: number;
  submittedAt: string;
  reviewStatus: ReviewStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  version: number;
}

export interface SupportReceipt {
  receiptId: string;
  requestId: string;
  campaignId: string;
  beneficiaryId: string;
  supportAmount: number;
  receivedAt: string;
  supportNote: string;
}

export interface Expense {
  expenseId: string;
  campaignId: string;
  amount: number;
  purpose: string;
  recordedAt: string;
  recordedBy: string;
}

export interface FinancialReport {
  reportId: string;
  campaignScope: string;
  campaignId?: string;
  fromDate: string;
  toDate: string;
  totalIncome: number;
  totalExpense: number;
  balanceDifference: number;
  createdAt: string;
  createdBy: string;
}

export interface NotificationItem {
  notificationId: string;
  recipientAccountId: string;
  title: string;
  content: string;
  createdAt: string;
  sentAt?: string;
  deliveryStatus: DeliveryStatus;
}

export const ROLE_LABELS: Record<Role, string> = {
  DONOR: 'Nhà hảo tâm',
  VOLUNTEER: 'Tình nguyện viên',
  BENEFICIARY: 'Người thụ hưởng',
  ADMIN: 'Quản trị viên',
  ACCOUNTANT: 'Nhân viên kế toán',
};
