import React, { useCallback, useEffect, useState } from 'react';
import { Receipt, CheckCircle2, Eye, X, RefreshCw, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import {
  extractSupportApiError,
  hasRealSupportJwt,
  isSupportBackendUnreachable,
  supportApi,
  SupportReceiptDTO,
} from '../../api/support.api';

/** SupportHistoryForm — Presentation Form (UC 2.12: Xem lịch sử nhận hỗ trợ) */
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            SupportHistoryForm — UC 2.12
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Lịch sử nhận hỗ trợ &amp; Chứng từ</h1>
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
            {usingRealApi ? 'API thật' : 'Chế độ Demo'}
          </span>
          {usingRealApi && (
            <button
              type="button"
              onClick={() => void loadHistory()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          )}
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

      <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4 max-w-md">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Receipt className="w-6 h-6" />
        </div>
        <div>
          <p className="text-xs text-slate-500 font-medium">Tổng giá trị hỗ trợ đã tiếp nhận</p>
          <p className="font-heading text-2xl font-bold text-emerald-700 tabular-nums">
            {formatVND(totalReceived)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Mã chứng từ</th>
                <th className="py-3.5 px-4">Mã hồ sơ</th>
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4 text-right">Số tiền nhận</th>
                <th className="py-3.5 px-4">Thời điểm trao</th>
                <th className="py-3.5 px-4">Ghi chú biên bản</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang tải chứng từ nhận hỗ trợ...
                    </span>
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Bạn chưa có lịch sử nhận hỗ trợ nào được phê duyệt.
                  </td>
                </tr>
              ) : (
                list.map((r) => {
                  const camp = campaigns.find((c) => c.campaignId === r.campaignId);
                  return (
                    <tr key={r.receiptId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-primary-800">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {r.receiptId}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{r.requestId}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {r.campaignName || camp?.campaignName || r.campaignId}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        {formatVND(r.supportAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(r.receivedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{r.supportNote}</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-emerald-700">UC 2.12 — Biên nhận giải ngân hỗ trợ</p>
                <h2 className="font-heading text-base font-bold text-emerald-900">{selected.receiptId}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-emerald-600 hover:text-emerald-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="text-center py-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-500">Số tiền hỗ trợ đã tiếp nhận</p>
                <p className="font-heading text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatVND(selected.supportAmount)}
                </p>
              </div>
              <dl className="space-y-2">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Mã hồ sơ</dt>
                  <dd className="font-mono font-semibold text-slate-900">{selected.requestId}</dd>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Chiến dịch</dt>
                  <dd className="font-semibold text-slate-900 text-right">
                    {selected.campaignName ||
                      campaigns.find((c) => c.campaignId === selected.campaignId)?.campaignName ||
                      selected.campaignId}
                  </dd>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Thời điểm trao</dt>
                  <dd className="text-slate-800">{formatDateTime(selected.receivedAt)}</dd>
                </div>
                {selected.reviewedBy && (
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <dt className="text-slate-500">Người phê duyệt</dt>
                    <dd className="font-semibold text-slate-800">{selected.reviewedBy}</dd>
                  </div>
                )}
              </dl>
              <div className="p-3 rounded-lg bg-slate-50 text-slate-700">
                <strong>Ghi chú biên bản:</strong> {selected.supportNote || 'Không có ghi chú.'}
              </div>
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                >
                  Đóng chứng từ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
