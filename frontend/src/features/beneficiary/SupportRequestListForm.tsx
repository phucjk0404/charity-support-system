import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Paperclip, AlertCircle, Eye, X, RefreshCw, Loader2, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import {
  extractSupportApiError,
  hasRealSupportJwt,
  isSupportBackendUnreachable,
  supportApi,
  SupportRequestDTO,
} from '../../api/support.api';

/** SupportRequestListForm — Presentation Form (UC 2.11: Xem danh sách đăng ký nhận hỗ trợ) */
export const SupportRequestListForm: React.FC = () => {
  const { currentUser, supportRequests: demoRequests, campaigns } = useAppStore();
  const [apiList, setApiList] = useState<SupportRequestDTO[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<SupportRequestDTO | null>(null);

  const loadRequests = useCallback(async () => {
    if (!hasRealSupportJwt()) {
      setUsingRealApi(false);
      setApiList(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await supportApi.myRequests();
      if (res.success && Array.isArray(res.data)) {
        setApiList(res.data);
        setUsingRealApi(true);
      }
    } catch (err) {
      if (isSupportBackendUnreachable(err)) {
        setUsingRealApi(false);
        setApiList(null);
      } else {
        setError(extractSupportApiError(err, 'Không thể tải danh sách hồ sơ hỗ trợ.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const demoList: SupportRequestDTO[] = currentUser
    ? demoRequests.filter((r) => r.beneficiaryId === currentUser.accountId)
    : demoRequests;
  const list = usingRealApi && apiList ? apiList : demoList;

  const handleOpenDetail = async (req: SupportRequestDTO) => {
    if (!usingRealApi) {
      setSelected(req);
      return;
    }
    try {
      const res = await supportApi.getRequestDetail(req.requestId);
      setSelected(res.data || req);
    } catch {
      setSelected(req);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            SupportRequestListForm — UC 2.11
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Hồ sơ đề nghị hỗ trợ đã gửi</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              usingRealApi
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {usingRealApi ? 'API thật' : 'Chế độ Demo'}
          </span>
          {usingRealApi && (
            <button
              type="button"
              onClick={() => void loadRequests()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          )}
          <Link
            to="/beneficiary/request"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold"
          >
            <LifeBuoy className="w-4 h-4" />
            Lập hồ sơ mới
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        {loading && list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang tải danh sách hồ sơ...
          </div>
        ) : list.length === 0 ? (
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
                      {req.campaignName || camp?.campaignName || req.campaignId}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Mức đề nghị</p>
                    <p className="font-heading text-lg font-bold text-primary-900 tabular-nums">
                      {formatVND(req.requestedAmount)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed line-clamp-3">{req.circumstanceDetail}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 text-primary-700 font-medium">
                    <Paperclip className="w-3.5 h-3.5" />
                    {req.evidenceDocumentUrl || 'Không đính kèm'}
                  </span>
                  <div className="flex items-center gap-3">
                    <span>Nộp lúc: {formatDateTime(req.submittedAt)}</span>
                    <button
                      type="button"
                      onClick={() => void handleOpenDetail(req)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 font-semibold text-slate-700 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Chi tiết
                    </button>
                  </div>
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

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-primary-50 border-b border-primary-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-primary-700">UC 2.11 — Chi tiết hồ sơ đề nghị hỗ trợ</p>
                <h2 className="font-heading text-base font-bold text-primary-900">{selected.requestId}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <StatusBadge status={selected.reviewStatus} />
                <span className="font-heading text-lg font-bold text-primary-900 tabular-nums">
                  {formatVND(selected.requestedAmount)}
                </span>
              </div>
              <div className="space-y-2">
                <p>
                  <span className="text-slate-500">Chiến dịch:</span>{' '}
                  <strong className="text-slate-900">
                    {selected.campaignName ||
                      campaigns.find((c) => c.campaignId === selected.campaignId)?.campaignName ||
                      selected.campaignId}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Thời điểm nộp:</span>{' '}
                  <span className="text-slate-800">{formatDateTime(selected.submittedAt)}</span>
                </p>
                <p>
                  <span className="text-slate-500">Minh chứng đính kèm:</span>{' '}
                  <span className="font-mono text-primary-700">{selected.evidenceDocumentUrl || '—'}</span>
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700 text-sm leading-relaxed">
                {selected.circumstanceDetail}
              </div>
              {selected.reviewedAt && (
                <p className="text-slate-500">
                  Thẩm định bởi <strong>{selected.reviewedBy}</strong> lúc {formatDateTime(selected.reviewedAt)}
                </p>
              )}
              {selected.rejectionReason && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
                  <strong>Lý do từ chối:</strong> {selected.rejectionReason}
                </div>
              )}
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-lg bg-primary-600 text-white font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
