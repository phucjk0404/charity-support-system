import React from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Paperclip, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** SupportRequestListForm — Presentation Form (UC 2.11: Xem danh sách đăng ký nhận hỗ trợ) */
export const SupportRequestListForm: React.FC = () => {
  const { currentUser, supportRequests, campaigns } = useAppStore();
  const list = currentUser
    ? supportRequests.filter((r) => r.beneficiaryId === currentUser.accountId)
    : supportRequests;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            SupportRequestListForm — UC 2.11
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Hồ sơ đề nghị hỗ trợ đã gửi</h1>
        </div>
        <Link
          to="/beneficiary/request"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold"
        >
          <LifeBuoy className="w-4 h-4" />
          Lập hồ sơ mới
        </Link>
      </div>

      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Bạn chưa gửi hồ sơ đề nghị nhận hỗ trợ nào.
          </div>
        ) : (
          list.map((req) => {
            const camp = campaigns.find((c) => c.campaignId === req.campaignId);
            return (
              <div key={req.requestId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">{req.requestId}</span>
                      <StatusBadge status={req.reviewStatus} />
                    </div>
                    <h2 className="font-heading text-base font-bold text-slate-900 mt-1">
                      {camp?.campaignName || req.campaignId}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Mức đề nghị</p>
                    <p className="font-heading text-lg font-bold text-primary-900 tabular-nums">
                      {formatVND(req.requestedAmount)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{req.circumstanceDetail}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 text-primary-700 font-medium">
                    <Paperclip className="w-3.5 h-3.5" />
                    {req.evidenceDocumentUrl}
                  </span>
                  <span>Nộp lúc: {formatDateTime(req.submittedAt)}</span>
                </div>

                {req.rejectionReason && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Lý do từ chối:</strong> {req.rejectionReason}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
