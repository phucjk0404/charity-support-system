import React, { useState } from 'react';
import { CheckCircle2, XCircle, Paperclip, Mail, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** SupportReviewForm — Presentation Form (UC 2.14 & UC 2.19: Duyệt hồ sơ người thụ hưởng) */
export const SupportReviewForm: React.FC = () => {
  const { supportRequests, campaigns, reviewSupportRequest } = useAppStore();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const pendingCount = supportRequests.filter((r) => r.reviewStatus === 'PENDING').length;

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          SupportReviewForm — UC 2.14 + Async Notification (UC 2.19)
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">
          Thẩm định & duyệt hồ sơ người thụ hưởng ({pendingCount} chờ duyệt)
        </h1>
      </div>

      <div className="space-y-3">
        {supportRequests.map((req) => {
          const camp = campaigns.find((c) => c.campaignId === req.campaignId);
          return (
            <div key={req.requestId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{req.requestId}</span>
                    <StatusBadge status={req.reviewStatus} />
                    <span className="text-[11px] text-slate-400 font-mono">@Version={req.version}</span>
                  </div>
                  <h2 className="font-heading text-base font-bold text-slate-900 mt-1">
                    {req.beneficiaryName}
                  </h2>
                  <p className="text-xs text-slate-500">{req.beneficiaryAddress}</p>
                  <p className="text-xs font-semibold text-primary-800 mt-0.5">
                    Chiến dịch: {camp?.campaignName || req.campaignId}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Mức hỗ trợ đề nghị</p>
                  <p className="font-heading text-xl font-bold text-cta-600 tabular-nums">
                    {formatVND(req.requestedAmount)}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl leading-relaxed">
                {req.circumstanceDetail}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 text-primary-700 font-medium">
                  <Paperclip className="w-3.5 h-3.5" />
                  Minh chứng: {req.evidenceDocumentUrl}
                </span>
                <span>Nộp lúc: {formatDateTime(req.submittedAt)}</span>
              </div>

              {req.reviewStatus === 'PENDING' ? (
                <div className="pt-3 border-t border-slate-100">
                  {rejectingId === req.requestId ? (
                    <div className="space-y-2">
                      {rejectError && (
                        <div
                          role="alert"
                          className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{rejectError}</span>
                        </div>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={reason}
                          onChange={(e) => {
                            setReason(e.target.value);
                            if (rejectError) setRejectError('');
                          }}
                          placeholder="Bắt buộc nhập lý do từ chối hồ sơ hỗ trợ..."
                          className="flex-1 px-3 py-2 rounded-lg border border-red-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-200"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!reason.trim()) {
                              setRejectError('Khi từ chối hồ sơ người thụ hưởng bắt buộc phải nhập lý do từ chối.');
                              return;
                            }
                            reviewSupportRequest(req.requestId, false, reason.trim());
                            setRejectingId(null);
                            setReason('');
                            setRejectError('');
                          }}
                          className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Xác nhận từ chối
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(null);
                            setReason('');
                            setRejectError('');
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-primary-600" />
                        {camp && camp.status !== 'OPEN'
                          ? 'Chiến dịch đã đóng/hoàn thành — không thể phê duyệt thêm hồ sơ.'
                          : 'Tự động tạo SupportReceipt & thông báo bất đồng bộ khi duyệt'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(req.requestId);
                            setReason('');
                            setRejectError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Từ chối
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(camp && camp.status !== 'OPEN')}
                          onClick={() => reviewSupportRequest(req.requestId, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Phê duyệt hỗ trợ
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 pt-1">
                  Đã thẩm định bởi <strong>{req.reviewedBy}</strong> lúc {formatDateTime(req.reviewedAt || '')}
                  {req.rejectionReason ? ` — Lý do: ${req.rejectionReason}` : ''}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
