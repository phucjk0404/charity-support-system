import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, RefreshCw, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { DonationDetailForm } from './DonationDetailForm';
import {
  donationApi,
  DonationDetailDTO,
  extractDonationApiError,
  hasRealDonationJwt,
  isDonationBackendUnreachable,
} from '../../api/donation.api';

/** DonationHistoryForm — Presentation Form (UC 2.6: Xem lịch sử quyên góp) */
export const DonationHistoryForm: React.FC = () => {
  const { currentUser, donations: demoDonations, campaigns, completePaymentCallback, pushToast } = useAppStore();
  const [selected, setSelected] = useState<DonationDetailDTO | null>(null);
  const [includeUnconfirmed, setIncludeUnconfirmed] = useState(false);

  const [apiDonations, setApiDonations] = useState<DonationDetailDTO[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retryingTxnId, setRetryingTxnId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    if (!hasRealDonationJwt()) {
      setUsingRealApi(false);
      setApiDonations(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await donationApi.myHistory(includeUnconfirmed);
      if (res.success && Array.isArray(res.data)) {
        setApiDonations(res.data);
        setUsingRealApi(true);
      }
    } catch (err) {
      if (isDonationBackendUnreachable(err)) {
        setUsingRealApi(false);
        setApiDonations(null);
      } else {
        setError(extractDonationApiError(err, 'Không thể tải lịch sử quyên góp.'));
      }
    } finally {
      setLoading(false);
    }
  }, [includeUnconfirmed]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const demoList: DonationDetailDTO[] = (currentUser
    ? demoDonations.filter((d) => d.donorAccountId === currentUser.accountId)
    : demoDonations
  ).filter((d) => includeUnconfirmed || d.confirmed);

  const myDonations = usingRealApi && apiDonations ? apiDonations : demoList;

  const totalConfirmed = myDonations
    .filter((d) => d.confirmed)
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);

  const handleOpenDetail = async (item: DonationDetailDTO) => {
    if (!usingRealApi) {
      setSelected(item);
      return;
    }
    try {
      const res = await donationApi.getDetail(item.donationId);
      setSelected(res.data || item);
    } catch {
      setSelected(item);
    }
  };

  const handleRetryReconcile = async (d: DonationDetailDTO) => {
    if (!usingRealApi) {
      completePaymentCallback(d.transactionId, 'SUCCESS');
      return;
    }
    setRetryingTxnId(d.transactionId);
    setError('');
    try {
      const amount = Number(d.amount) > 0 ? Number(d.amount) : 100000;
      await donationApi.simulateGatewayCallback({
        transactionId: d.transactionId,
        amount,
        status: 'SUCCESS',
      });
      pushToast({
        type: 'success',
        title: 'Đối soát lại giao dịch thành công',
        description: `Mã giao dịch ${d.transactionId} đã được xác nhận.`,
      });
      await loadHistory();
    } catch (err) {
      setError(extractDonationApiError(err, 'Không thể đối soát lại giao dịch.'));
    } finally {
      setRetryingTxnId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            DonationHistoryForm — UC 2.6
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Lịch sử quyên góp của bạn</h1>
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
          <Link
            to="/donor/donate"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cta-500 hover:bg-cta-600 text-white text-sm font-semibold transition-colors"
          >
            <Heart className="w-4 h-4" />
            Quyên góp thêm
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

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Tổng tiền đã xác nhận</p>
          <p className="font-heading text-xl font-bold text-primary-900 mt-1 tabular-nums">
            {formatVND(totalConfirmed)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Số lượt hiển thị</p>
          <p className="font-heading text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {myDonations.length} giao dịch
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Giao dịch chờ đối soát (PENDING_RETRY)</p>
          <p className="font-heading text-xl font-bold text-amber-600 mt-1 tabular-nums">
            {myDonations.filter((d) => d.paymentStatus === 'PENDING_RETRY').length}
          </p>
        </div>
      </div>

      {/* Filter bar (AS01 3.6.3: default confirmed only) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setIncludeUnconfirmed(false)}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              !includeUnconfirmed ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Đã xác nhận thành công (mặc định)
          </button>
          <button
            type="button"
            onClick={() => setIncludeUnconfirmed(true)}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              includeUnconfirmed ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tất cả (gồm chờ đối soát / thất bại)
          </button>
        </div>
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

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Mã giao dịch</th>
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4 text-right">Số tiền</th>
                <th className="py-3.5 px-4">Thời điểm</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && myDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang tải lịch sử quyên góp...
                    </span>
                  </td>
                </tr>
              ) : myDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Bạn chưa có khoản quyên góp nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                myDonations.map((d) => {
                  const camp = campaigns.find((c) => c.campaignId === d.campaignId);
                  return (
                    <tr key={d.donationId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-800">
                        {d.transactionId}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 line-clamp-1">
                          {d.campaignName || camp?.campaignName || d.campaignId}
                        </p>
                        {d.message && <p className="text-xs text-slate-500 line-clamp-1">{d.message}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-primary-900 tabular-nums">
                        {formatVND(d.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(d.donatedAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={d.paymentStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        {d.paymentStatus === 'PENDING_RETRY' && (
                          <button
                            type="button"
                            disabled={retryingTxnId === d.transactionId}
                            onClick={() => void handleRetryReconcile(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${retryingTxnId === d.transactionId ? 'animate-spin' : ''}`}
                            />
                            Đối soát lại
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chứng từ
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
        <DonationDetailForm
          donation={selected}
          campaign={campaigns.find((c) => c.campaignId === selected.campaignId)}
          campaignName={selected.campaignName}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
};
