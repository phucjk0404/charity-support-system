import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Paperclip,
  Mail,
  AlertCircle,
  RefreshCw,
  Loader2,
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
          ? `Đã phê duyệt hồ sơ ${req.requestId} và gửi thông báo kết quả.`
          : `Đã từ chối hồ sơ ${req.requestId}.`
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
            ? `Đã phê duyệt hồ sơ ${req.requestId}, lập biên nhận giải ngân và gửi email thông báo tới người thụ hưởng.`
            : `Đã từ chối hồ sơ ${req.requestId} và gửi email thông báo tới người thụ hưởng.`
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#202722]">
            Thẩm định hồ sơ hỗ trợ
          </h1>
          <p className="text-sm text-[#606B65] mt-1 tabular-nums">
            Xem xét hoàn cảnh, đối chiếu minh chứng và phê duyệt giải ngân ({pendingCount} hồ sơ đang chờ duyệt).
          </p>
        </div>
        {usingRealApi && (
          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-lg bg-white border border-[#E5E7E2] text-xs font-medium">
        {(
          [
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PENDING', label: 'Chờ duyệt' },
            { id: 'APPROVED', label: 'Đã duyệt' },
            { id: 'REJECTED', label: 'Đã từ chối' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-md cursor-pointer transition-colors ${
              statusFilter === tab.id ? 'bg-[#174A3A] text-white' : 'text-[#606B65] hover:text-[#202722]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {pageNotice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#EDF6F1] border border-[#CBE3D6] text-xs text-[#1E6F4E] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            aria-label="Đóng thông báo"
            className="text-[#1E6F4E] hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => void loadRequests()}
            className="underline font-medium cursor-pointer"
          >
            Tải lại
          </button>
        </div>
      )}

      <div className="space-y-3">
        {loading && list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
            Đang tải hồ sơ người thụ hưởng...
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65]">
            Không có hồ sơ hỗ trợ nào ở trạng thái đã chọn.
          </div>
        ) : (
          list.map((req) => {
            const camp = campaigns.find((c) => c.campaignId === req.campaignId);
            const campaignStatus = req.campaignStatus || camp?.status;
            const isCampaignClosed = Boolean(campaignStatus && campaignStatus !== 'OPEN');
            const isBusy = processingId === req.requestId;

            return (
              <div key={req.requestId} className="bg-white rounded-xl border border-[#E5E7E2] p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#606B65]">{req.requestId}</span>
                      <StatusBadge status={req.reviewStatus} />
                    </div>
                    <h2 className="text-base font-semibold text-[#202722] mt-1">{req.beneficiaryName}</h2>
                    {req.beneficiaryAddress && (
                      <p className="text-xs text-[#606B65]">{req.beneficiaryAddress}</p>
                    )}
                    <p className="text-xs font-medium text-[#174A3A] mt-0.5">
                      Chiến dịch: {req.campaignName || camp?.campaignName || req.campaignId}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#606B65]">Mức hỗ trợ đề nghị</p>
                    <p className="font-editorial text-xl font-semibold text-[#174A3A] tabular-nums">
                      {formatVND(req.requestedAmount)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#202722] bg-[#FAF9F6] border border-[#E5E7E2] p-3.5 rounded-lg leading-relaxed">
                  {req.circumstanceDetail}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#606B65]">
                  <span className="inline-flex items-center gap-1.5 text-[#174A3A] font-medium">
                    <Paperclip className="w-3.5 h-3.5" />
                    Minh chứng: {req.evidenceDocumentUrl || 'Không đính kèm'}
                  </span>
                  <span className="tabular-nums">Nộp lúc: {formatDateTime(req.submittedAt)}</span>
                </div>

                {req.reviewStatus === 'PENDING' ? (
                  <div className="pt-3 border-t border-[#E5E7E2]">
                    {rejectingId === req.requestId ? (
                      <div className="space-y-2">
                        {rejectError && (
                          <div
                            role="alert"
                            className="p-2.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-center gap-1.5"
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
                            placeholder="Nhập lý do từ chối hồ sơ hỗ trợ..."
                            className="flex-1 px-3 py-2 rounded-lg border border-[#E8C8C8] text-xs text-[#202722] focus:outline-none focus:border-[#A62C2B]"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              if (!reason.trim()) {
                                setRejectError('Vui lòng nhập lý do từ chối hồ sơ.');
                                return;
                              }
                              await handleDecision(req, false, reason.trim());
                              setRejectingId(null);
                              setReason('');
                              setRejectError('');
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#A62C2B] hover:bg-[#8C2322] disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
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
                            className="px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#FAF9F6] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[#606B65] inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#174A3A]" />
                          {isCampaignClosed
                            ? 'Chiến dịch đã đóng — không thể phê duyệt thêm hồ sơ.'
                            : 'Tự động tạo biên nhận hỗ trợ và gửi thông báo sau khi phê duyệt'}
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
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8C8C8] bg-[#FBF1F1] text-[#A62C2B] hover:bg-[#F5E0E0] text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-4 h-4" />
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={isCampaignClosed || isBusy}
                            onClick={() => void handleDecision(req, true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:bg-[#C7CEC9] disabled:cursor-not-allowed text-white text-xs font-medium cursor-pointer"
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
                  <p className="text-xs text-[#606B65] pt-1 tabular-nums">
                    Đã thẩm định bởi <strong className="text-[#202722]">{req.reviewedBy}</strong> lúc{' '}
                    {formatDateTime(req.reviewedAt || '')}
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
