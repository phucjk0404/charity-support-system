import React from 'react';

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  OPEN: { label: 'Đang tiếp nhận', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CLOSED: { label: 'Đã đóng', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  COMPLETED: { label: 'Hoàn thành', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  ACTIVE: { label: 'Đang hoạt động', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOCKED: { label: 'Đã khóa', cls: 'bg-red-50 text-red-700 border-red-200' },
  PENDING: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  APPROVED: { label: 'Đã chấp thuận', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Đã từ chối', cls: 'bg-red-50 text-red-700 border-red-200' },
  SUCCESS: { label: 'Thành công', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED: { label: 'Thất bại', cls: 'bg-red-50 text-red-700 border-red-200' },
  PENDING_RETRY: { label: 'Chờ thử lại', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  SENT: { label: 'Đã gửi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ASSIGNED: { label: 'Đang tham gia', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cfg = STATUS_MAP[status] || {
    label: status,
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
};
