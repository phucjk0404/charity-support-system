import React from 'react';
import { Link } from 'react-router-dom';
import { HandHelping, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** RegisteredCampaignListForm — Presentation Form (UC 2.8: Xem danh sách chiến dịch đã đăng ký) */
export const RegisteredCampaignListForm: React.FC = () => {
  const { currentUser, volunteerRegistrations, campaigns } = useAppStore();
  const list = currentUser
    ? volunteerRegistrations.filter((r) => r.volunteerId === currentUser.accountId)
    : volunteerRegistrations;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            RegisteredCampaignListForm — UC 2.8
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Chiến dịch đã đăng ký tình nguyện</h1>
        </div>
        <Link
          to="/volunteer/register"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors"
        >
          <HandHelping className="w-4 h-4" />
          Đăng ký chiến dịch mới
        </Link>
      </div>

      <div className="space-y-3">
        {list.map((reg) => {
          const camp = campaigns.find((c) => c.campaignId === reg.campaignId);
          return (
            <div
              key={reg.registrationId}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{reg.registrationId}</span>
                  <StatusBadge status={reg.reviewStatus} />
                </div>
                <Link
                  to={`/campaigns/${reg.campaignId}`}
                  className="block font-heading text-base font-bold text-slate-900 hover:text-primary-700"
                >
                  {camp?.campaignName || reg.campaignId}
                </Link>
                <p className="text-xs text-slate-600">
                  <strong>Kỹ năng:</strong> {reg.skills} • <strong>Lịch rảnh:</strong> {reg.availability}
                </p>
                {reg.note && <p className="text-xs text-slate-500 italic">"{reg.note}"</p>}
                {reg.rejectionReason && (
                  <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700 flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Lý do từ chối:</strong> {reg.rejectionReason}
                    </span>
                  </div>
                )}
              </div>
              <div className="text-xs text-slate-500 md:text-right shrink-0 space-y-1">
                <p>Gửi lúc: {formatDateTime(reg.registeredAt)}</p>
                {reg.reviewedAt && <p>Duyệt lúc: {formatDateTime(reg.reviewedAt)}</p>}
                {reg.reviewedBy && <p>Người duyệt: {reg.reviewedBy}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
