import React from 'react';

const STATUS_MAP: Record<string, { label: string; dot: string; cls: string }> = {
  OPEN: {
    label: 'Đang tiếp nhận',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  CLOSED: {
    label: 'Đã đóng',
    dot: 'bg-[#606B65]',
    cls: 'bg-[#F3F2EC] text-[#4C5651] border-[#E5E7E2]',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    dot: 'bg-[#174A3A]',
    cls: 'bg-[#F1F6F4] text-[#174A3A] border-[#C5DAD1]',
  },
  ACTIVE: {
    label: 'Đang hoạt động',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  LOCKED: {
    label: 'Đã khóa',
    dot: 'bg-[#A62C2B]',
    cls: 'bg-[#FDF1F1] text-[#8E2322] border-[#EFCAC9]',
  },
  PENDING: {
    label: 'Chờ thẩm định',
    dot: 'bg-[#9A5B13]',
    cls: 'bg-[#FDF6EC] text-[#7D490E] border-[#EED9B7]',
  },
  APPROVED: {
    label: 'Đã chấp thuận',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  REJECTED: {
    label: 'Từ chối',
    dot: 'bg-[#A62C2B]',
    cls: 'bg-[#FDF1F1] text-[#8E2322] border-[#EFCAC9]',
  },
  SUCCESS: {
    label: 'Đã xác nhận',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  FAILED: {
    label: 'Thất bại',
    dot: 'bg-[#A62C2B]',
    cls: 'bg-[#FDF1F1] text-[#8E2322] border-[#EFCAC9]',
  },
  PENDING_RETRY: {
    label: 'Đang đối soát',
    dot: 'bg-[#9A5B13]',
    cls: 'bg-[#FDF6EC] text-[#7D490E] border-[#EED9B7]',
  },
  SENT: {
    label: 'Đã gửi',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  ASSIGNED: {
    label: 'Đang tham gia',
    dot: 'bg-[#174A3A]',
    cls: 'bg-[#F1F6F4] text-[#174A3A] border-[#C5DAD1]',
  },
};

const NOTIFICATION_STATUS_MAP: Record<string, { label: string; dot: string; cls: string }> = {
  SENT: {
    label: 'Đã gửi email',
    dot: 'bg-[#1E6F4E]',
    cls: 'bg-[#EEF6F2] text-[#174A3A] border-[#CDE2D7]',
  },
  PENDING: {
    label: 'Đang gửi email',
    dot: 'bg-[#9A5B13]',
    cls: 'bg-[#FDF6EC] text-[#7D490E] border-[#EED9B7]',
  },
  PENDING_RETRY: {
    label: 'Chờ gửi lại email',
    dot: 'bg-[#9A5B13]',
    cls: 'bg-[#FDF6EC] text-[#7D490E] border-[#EED9B7]',
  },
  FAILED: {
    label: 'Gửi email lỗi',
    dot: 'bg-[#A62C2B]',
    cls: 'bg-[#FDF1F1] text-[#8E2322] border-[#EFCAC9]',
  },
};

export const StatusBadge: React.FC<{ status: string; context?: 'default' | 'notification' }> = ({
  status,
  context = 'default',
}) => {
  const map = context === 'notification' ? NOTIFICATION_STATUS_MAP : STATUS_MAP;
  const cfg = map[status] || STATUS_MAP[status] || {
    label: status,
    dot: 'bg-[#606B65]',
    cls: 'bg-[#F3F2EC] text-[#4C5651] border-[#E5E7E2]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${cfg.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />
      {cfg.label}
    </span>
  );
};
