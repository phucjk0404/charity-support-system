import React, { useState } from 'react';
import { CheckCircle2, XCircle, Mail } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** VolunteerReviewForm — Presentation Form (UC 2.15 & UC 2.19: Duyệt đăng ký tình nguyện viên) */
export const VolunteerReviewForm: React.FC = () => {
  const { volunteerRegistrations, campaigns, reviewVolunteerRegistration } = useAppStore();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const pendingCount = volunteerRegistrations.filter((r) => r.reviewStatus === 'PENDING').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            VolunteerReviewForm — UC 2.15 + Async Notification (UC 2.19)
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Xét duyệt đăng ký tham gia chiến dịch ({pendingCount} chờ duyệt)
          </h1>
        </div>
      </div>

      <div className="space-y-3">
        {volunteerRegistrations.map((reg) => {
          const camp = campaigns.find((c) => c.campaignId === reg.campaignId);
          return (
            <div key={reg.registrationId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{reg.registrationId}</span>
                    <StatusBadge status={reg.reviewStatus} />
                    <span className="text-[11px] text-slate-400 font-mono">@Version={reg.version}</span>
                  </div>
                  <h2 className="font-heading text-base font-bold text-slate-900 mt-1">
                    {reg.volunteerName}{' '}
                    <span className="text-xs font-normal text-slate-500">({reg.volunteerEmail})</span>
                  </h2>
                  <p className="text-xs font-semibold text-primary-800 mt-0.5">
                    Chiến dịch: {camp?.campaignName || reg.campaignId}
                  </p>
                </div>
                <span className="text-xs text-slate-500">Gửi lúc: {formatDateTime(reg.registeredAt)}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                <p>
                  <strong>Kỹ năng:</strong> {reg.skills}
                </p>
                <p>
                  <strong>Lịch rảnh:</strong> {reg.availability}
                </p>
                {reg.note && (
                  <p className="sm:col-span-2 text-slate-600 italic">
                    <strong>Ghi chú:</strong> {reg.note}
                  </p>
                )}
              </div>

              {reg.reviewStatus === 'PENDING' ? (
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  {rejectingId === reg.registrationId ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Nhập lý do từ chối đơn đăng ký..."
                        className="flex-1 px-3 py-2 rounded-lg border border-red-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          reviewVolunteerRegistration(
                            reg.registrationId,
                            false,
                            reason.trim() || 'Chưa phù hợp yêu cầu chiến dịch'
                          );
                          setRejectingId(null);
                          setReason('');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Xác nhận từ chối
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-primary-600" />
                        Tự động đẩy thông báo qua NotificationQueue sau khi duyệt
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectingId(reg.registrationId)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Từ chối
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewVolunteerRegistration(reg.registrationId, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Chấp thuận
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 pt-1">
                  Đã xử lý bởi <strong>{reg.reviewedBy}</strong> lúc {formatDateTime(reg.reviewedAt || '')}
                  {reg.rejectionReason ? ` — Lý do: ${reg.rejectionReason}` : ''}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
