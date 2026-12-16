import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, X, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import {
  extractSupportApiError,
  hasRealSupportJwt,
  isSupportBackendUnreachable,
  supportApi,
  SupportReceiptDTO,
} from '../../api/support.api';

export const SupportHistoryForm: React.FC = () => {
  const { currentUser, supportReceipts: demoReceipts, campaigns } = useAppStore();
  const [apiReceipts, setApiReceipts] = useState<SupportReceiptDTO[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<SupportReceiptDTO | null>(null);

  const loadHistory = useCallback(async () => {
    if (!hasRealSupportJwt()) {
      setUsingRealApi(false);
      setApiReceipts(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await supportApi.myHistory();
      if (res.success && Array.isArray(res.data)) {
        setApiReceipts(res.data);
        setUsingRealApi(true);
      }
    } catch (err) {
      if (isSupportBackendUnreachable(err)) {
        setUsingRealApi(false);
        setApiReceipts(null);
      } else {
        setError(extractSupportApiError(err, 'Không thể tải lịch sử nhận hỗ trợ.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const demoList: SupportReceiptDTO[] = currentUser
    ? demoReceipts.filter((r) => r.beneficiaryId === currentUser.accountId)
    : demoReceipts;
  const list = usingRealApi && apiReceipts ? apiReceipts : demoList;
  const totalReceived = list.reduce((s, r) => s + Number(r.supportAmount || 0), 0);

  const handleOpenDetail = async (r: SupportReceiptDTO) => {
    if (!usingRealApi) {
      setSelected(r);
      return;
    }
    try {
      const res = await supportApi.getReceiptDetail(r.receiptId);
      setSelected(res.data || r);
    } catch {
      setSelected(r);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
            Lịch sử nhận hỗ trợ
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Danh sách các khoản hỗ trợ đã giải ngân kèm biên nhận xác nhận bàn giao.
          </p>
        </div>
        {usingRealApi && (
          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        )}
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

      <div className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7E2] max-w-2xl">
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Tổng giá trị hỗ trợ đã tiếp nhận</p>
          <p className="font-editorial text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">
            {formatVND(totalReceived)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Số đợt tiếp nhận</p>
          <p className="font-editorial text-2xl font-semibold text-[#202722] mt-1 tabular-nums">
            {list.length} biên nhận
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                <th className="py-3.5 px-4">Mã biên nhận</th>
                <th className="py-3.5 px-4">Mã hồ sơ</th>
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4 text-right">Số tiền nhận</th>
                <th className="py-3.5 px-4">Thời điểm trao</th>
                <th className="py-3.5 px-4">Ghi chú biên bản</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2]">
              {loading && list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#606B65]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
                      Đang tải biên nhận hỗ trợ...
                    </span>
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#606B65]">
                    Bạn chưa có lịch sử nhận hỗ trợ nào được phê duyệt.
                  </td>
                </tr>
              ) : (
                list.map((r) => {
                  const camp = campaigns.find((c) => c.campaignId === r.campaignId);
                  return (
                    <tr key={r.receiptId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#174A3A]">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1E6F4E]" />
                          {r.receiptId}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#606B65]">{r.requestId}</td>
                      <td className="py-3.5 px-4 font-medium text-[#202722]">
                        {r.campaignName || camp?.campaignName || r.campaignId}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#174A3A] tabular-nums whitespace-nowrap">
                        {formatVND(r.supportAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606B65] whitespace-nowrap tabular-nums">
                        {formatDateTime(r.receivedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606B65]">{r.supportNote}</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Biên nhận giải ngân hỗ trợ</p>
                <h2 className="font-editorial text-lg font-semibold text-[#202722]">{selected.receiptId}</h2>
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
              <div className="text-center py-4 px-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
                <p className="text-[#606B65]">Số tiền hỗ trợ đã tiếp nhận</p>
                <p className="font-editorial text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">
                  {formatVND(selected.supportAmount)}
                </p>
              </div>
              <dl className="space-y-2.5">
                <div className="flex justify-between py-1.5 border-b border-[#F3F2EC]">
                  <dt className="text-[#606B65]">Mã hồ sơ</dt>
                  <dd className="font-mono font-medium text-[#202722]">{selected.requestId}</dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
                  <dt className="text-[#606B65]">Chiến dịch</dt>
                  <dd className="font-medium text-[#202722] text-right">
                    {selected.campaignName ||
                      campaigns.find((c) => c.campaignId === selected.campaignId)?.campaignName ||
                      selected.campaignId}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#F3F2EC]">
                  <dt className="text-[#606B65]">Thời điểm trao</dt>
                  <dd className="text-[#202722] tabular-nums">{formatDateTime(selected.receivedAt)}</dd>
                </div>
                {selected.reviewedBy && (
                  <div className="flex justify-between py-1.5 border-b border-[#F3F2EC]">
                    <dt className="text-[#606B65]">Người phê duyệt</dt>
                    <dd className="font-medium text-[#202722]">{selected.reviewedBy}</dd>
                  </div>
                )}
              </dl>
              <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] text-[#202722] leading-relaxed">
                <strong>Ghi chú biên bản:</strong> {selected.supportNote || 'Không có ghi chú.'}
              </div>
            </div>
            <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
              >
                Đóng biên nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
