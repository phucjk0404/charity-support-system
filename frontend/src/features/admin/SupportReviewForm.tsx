import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Paperclip,
  Mail,
  AlertCircle,
  RefreshCw,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { ReviewStatus } from '../../types/domain';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import {
  extractSupportApiError,
  hasRealSupportJwt,
  isSupportBackendUnreachable,
  supportApi,
  SupportRequestDTO,
} from '../../api/support.api';

/** SupportReviewForm — Presentation Form (UC 2.14 & UC 2.19: Duyệt hồ sơ người thụ hưởng) */
export const SupportReviewForm: React.FC = () => {
  const { supportRequests: demoRequests, campaigns, reviewSupportRequest } = useAppStore();
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | 'ALL'>('ALL');
  const [apiRequests, setApiRequests] = useState<SupportRequestDTO[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [pageNotice, setPageNotice] = useState('');

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const loadRequests = useCallback(async () => {
    if (!hasRealSupportJwt()) {
      setUsingRealApi(false);
      setApiRequests(null);
      return;
    }
    setLoading(true);
    setPageError('');
    try {
      const res = await supportApi.listForAdmin(statusFilter);
      if (res.success && Array.isArray(res.data)) {
        setApiRequests(res.data);
        setUsingRealApi(true);
      }
    } catch (err) {
      if (isSupportBackendUnreachable(err)) {
        setUsingRealApi(false);
        setApiRequests(null);
      } else {
        setPageError(extractSupportApiError(err, 'Không thể tải danh sách hồ sơ cần thẩm định.'));
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const list: SupportRequestDTO[] = useMemo(() => {
    if (usingRealApi && apiRequests) {
      return apiRequests;
    }
    return statusFilter === 'ALL'
      ? demoRequests
      : demoRequests.filter((r) => r.reviewStatus === statusFilter);
  }, [usingRealApi, apiRequests, demoRequests, statusFilter]);

  const pendingCount = list.filter((r) => r.reviewStatus === 'PENDING').length;

  const handleDecision = async (req: SupportRequestDTO, approve: boolean, rejectionReason?: string) => {
    setPageError('');
    setPageNotice('');

    if (!usingRealApi) {
      reviewSupportRequest(req.requestId, approve, rejectionReason);
      setPageNotice(
        approve
          ? `Đã phê duyệt hồ sơ ${req.requestId} và phát thông báo (Demo).`
          : `Đã từ chối hồ sơ ${req.requestId} (Demo).`
      );
      return;
    }

    setProcessingId(req.requestId);
    try {
      const res = await supportApi.reviewRequest(req.requestId, {
        approve,
        rejectionReason,
        version: req.version,
      });
      if (res.success && res.data) {
        setApiRequests((prev) =>
          prev
            ? prev
                .map((item) => (item.requestId === req.requestId ? res.data! : item))
                .filter((item) => statusFilter === 'ALL' || item.reviewStatus === statusFilter)
            : prev
        );
        setPageNotice(
          approve
            ? `Đã phê duyệt hồ sơ ${req.requestId}, tạo chứng từ SupportReceipt và đưa email kết quả vào hàng đợi UC 2.19.`
            : `Đã từ chối hồ sơ ${req.requestId} và đưa email kết quả vào hàng đợi UC 2.19.`
        );
      }
    } catch (err) {
      setPageError(extractSupportApiError(err, 'Không thể lưu kết quả thẩm định hồ sơ.'));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            SupportReviewForm — UC 2.14 + Async Notification (UC 2.19)
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Thẩm định &amp; duyệt hồ sơ người thụ hưởng ({pendingCount} chờ duyệt)
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              usingRealApi
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {usingRealApi ? 'API thật (@Version + UC 2.19)' : 'Chế độ Demo'}
          </span>
          {usingRealApi && (
            <button
              type="button"
              onClick={() => void loadRequests()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          )}
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
        {(
          [
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PENDING', label: 'Chờ duyệt (PENDING)' },
            { id: 'APPROVED', label: 'Đã duyệt (APPROVED)' },
            { id: 'REJECTED', label: 'Từ chối (REJECTED)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              statusFilter === tab.id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {pageNotice && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {pageError}
          </span>
          <button type="button" onClick={() => void loadRequests()} className="underline font-semibold cursor-pointer">
            Tải lại
          </button>
        </div>
      )}

      <div className="space-y-3">
        {loading && list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang tải hồ sơ người thụ hưởng...
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Không có hồ sơ hỗ trợ nào ở trạng thái đã chọn.
          </div>
        ) : (
          list.map((req) => {
            const camp = campaigns.find((c) => c.campaignId === req.campaignId);
            const campaignStatus = req.campaignStatus || camp?.status;
            const isCampaignClosed = Boolean(campaignStatus && campaignStatus !== 'OPEN');
            const isBusy = processingId === req.requestId;

            return (
              <div key={req.requestId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{req.requestId}</span>
                      <StatusBadge status={req.reviewStatus} />
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums">@Version={req.version}</span>
                    </div>
                    <h2 className="font-heading text-base font-bold text-slate-900 mt-1">
                      {req.beneficiaryName}
                    </h2>
                    {req.beneficiaryAddress && (
                      <p className="text-xs text-slate-500">{req.beneficiaryAddress}</p>
                    )}
                    <p className="text-xs font-semibold text-primary-800 mt-0.5">
                      Chiến dịch: {req.campaignName || camp?.campaignName || req.campaignId}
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
                    Minh chứng: {req.evidenceDocumentUrl || 'Không đính kèm'}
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
                            disabled={isBusy}
                            onClick={async () => {
                              if (!reason.trim()) {
                                setRejectError(
                                  'Khi từ chối hồ sơ người thụ hưởng bắt buộc phải nhập lý do từ chối.'
                                );
                                return;
                              }
                              await handleDecision(req, false, reason.trim());
                              setRejectingId(null);
                              setReason('');
                              setRejectError('');
                            }}
                            className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            {isBusy ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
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
                          {isCampaignClosed
                            ? 'Chiến dịch đã đóng/hoàn thành — không thể phê duyệt thêm hồ sơ.'
                            : 'Tự động tạo SupportReceipt & thông báo bất đồng bộ khi duyệt'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingId(req.requestId);
                              setReason('');
                              setRejectError('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-4 h-4" />
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={isCampaignClosed || isBusy}
                            onClick={() => void handleDecision(req, true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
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
          })
        )}
      </div>
    </div>
  );
};
