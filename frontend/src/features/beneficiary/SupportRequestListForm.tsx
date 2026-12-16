import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Paperclip, AlertCircle, Eye, X, RefreshCw, Loader2 } from 'lucide-react';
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
            Hồ sơ hỗ trợ đã gửi
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Theo dõi quá trình thẩm định và phản hồi từ ban điều phối quỹ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {usingRealApi && (
            <button
              type="button"
              onClick={() => void loadRequests()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          )}
          <Link
            to="/beneficiary/request"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors"
          >
            <LifeBuoy className="w-4 h-4" />
            Gửi hồ sơ mới
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-sm text-[#A62C2B] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        {loading && list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
            Đang tải danh sách hồ sơ...
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65]">
            Bạn chưa gửi hồ sơ đề nghị nhận hỗ trợ nào.
          </div>
        ) : (
          list.map((req) => {
            const camp = campaigns.find((c) => c.campaignId === req.campaignId);
            return (
              <div key={req.requestId} className="bg-white rounded-xl border border-[#E5E7E2] p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-[#606B65]">{req.requestId}</span>
                      <StatusBadge status={req.reviewStatus} />
                    </div>
                    <h2 className="text-base font-semibold text-[#202722] mt-1">
                      {req.campaignName || camp?.campaignName || req.campaignId}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#606B65]">Mức đề nghị</p>
                    <p className="font-editorial text-xl font-semibold text-[#174A3A] tabular-nums">
                      {formatVND(req.requestedAmount)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#202722] leading-relaxed line-clamp-3">{req.circumstanceDetail}</p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7E2] text-xs text-[#606B65]">
                  <span className="inline-flex items-center gap-1.5 text-[#174A3A] font-medium">
                    <Paperclip className="w-3.5 h-3.5" />
                    {req.evidenceDocumentUrl || 'Không đính kèm'}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums">Nộp lúc: {formatDateTime(req.submittedAt)}</span>
                    <button
                      type="button"
                      onClick={() => void handleOpenDetail(req)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] font-medium text-[#202722] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Chi tiết
                    </button>
                  </div>
                </div>

                {req.rejectionReason && (
                  <div className="p-3 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Lý do chưa được duyệt:</strong> {req.rejectionReason}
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
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Chi tiết hồ sơ đề nghị hỗ trợ</p>
                <h2 className="font-editorial text-lg font-semibold text-[#202722]">{selected.requestId}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <StatusBadge status={selected.reviewStatus} />
                <span className="font-editorial text-xl font-semibold text-[#174A3A] tabular-nums">
                  {formatVND(selected.requestedAmount)}
                </span>
              </div>
              <dl className="space-y-2 pt-2 border-t border-[#E5E7E2]">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Chiến dịch</dt>
                  <dd className="font-medium text-[#202722] text-right">
                    {selected.campaignName ||
                      campaigns.find((c) => c.campaignId === selected.campaignId)?.campaignName ||
                      selected.campaignId}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Thời điểm nộp</dt>
                  <dd className="text-[#202722] tabular-nums">{formatDateTime(selected.submittedAt)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Minh chứng đính kèm</dt>
                  <dd className="font-mono text-[#174A3A]">{selected.evidenceDocumentUrl || '—'}</dd>
                </div>
              </dl>
              <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] text-[#202722] text-sm leading-relaxed">
                {selected.circumstanceDetail}
              </div>
              {selected.reviewedAt && (
                <p className="text-[#606B65] tabular-nums">
                  Thẩm định bởi <strong className="text-[#202722]">{selected.reviewedBy}</strong> lúc{' '}
                  {formatDateTime(selected.reviewedAt)}
                </p>
              )}
              {selected.rejectionReason && (
                <div className="p-3 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B]">
                  <strong>Lý do chưa được duyệt:</strong> {selected.rejectionReason}
                </div>
              )}
            </div>
            <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
