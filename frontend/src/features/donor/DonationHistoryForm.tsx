import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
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

  const pendingRetryCount = myDonations.filter((d) => d.paymentStatus === 'PENDING_RETRY').length;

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
            Lịch sử đóng góp của bạn
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Theo dõi tất cả khoản đóng góp và tải biên nhận điện tử cho từng giao dịch.
          </p>
        </div>
        <Link
          to="/donor/donate"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C65D32] hover:bg-[#A94B25] text-white text-sm font-medium transition-colors"
        >
          <Heart className="w-4 h-4" />
          Quyên góp thêm
        </Link>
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

      {/* Summary Strip */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7E2]">
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Tổng tiền đã xác nhận</p>
          <p className="font-editorial text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">
            {formatVND(totalConfirmed)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Số lượt hiển thị</p>
          <p className="font-editorial text-2xl font-semibold text-[#202722] mt-1 tabular-nums">
            {myDonations.length} giao dịch
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Đang chờ đối soát</p>
          <p className="font-editorial text-2xl font-semibold text-[#9A5B13] mt-1 tabular-nums">
            {pendingRetryCount}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#E5E7E2] bg-white p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setIncludeUnconfirmed(false)}
            className={`px-3.5 py-1.5 rounded-md cursor-pointer transition-colors ${
              !includeUnconfirmed ? 'bg-[#174A3A] text-white' : 'text-[#606B65] hover:text-[#202722]'
            }`}
          >
            Đã xác nhận
          </button>
          <button
            type="button"
            onClick={() => setIncludeUnconfirmed(true)}
            className={`px-3.5 py-1.5 rounded-md cursor-pointer transition-colors ${
              includeUnconfirmed ? 'bg-[#174A3A] text-white' : 'text-[#606B65] hover:text-[#202722]'
            }`}
          >
            Tất cả giao dịch
          </button>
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

      {/* Ledger Table */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                <th className="py-3.5 px-4">Mã giao dịch</th>
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4 text-right">Số tiền</th>
                <th className="py-3.5 px-4">Thời điểm</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2]">
              {loading && myDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[#606B65]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
                      Đang tải lịch sử đóng góp...
                    </span>
                  </td>
                </tr>
              ) : myDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[#606B65]">
                    Bạn chưa có khoản đóng góp nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                myDonations.map((d) => {
                  const camp = campaigns.find((c) => c.campaignId === d.campaignId);
                  return (
                    <tr key={d.donationId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#202722]">
                        {d.transactionId}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#202722] line-clamp-1">
                          {d.campaignName || camp?.campaignName || d.campaignId}
                        </p>
                        {d.message && <p className="text-xs text-[#606B65] line-clamp-1 mt-0.5">{d.message}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#174A3A] tabular-nums whitespace-nowrap">
                        {formatVND(d.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606B65] whitespace-nowrap tabular-nums">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E8D5BA] bg-[#FBF5EC] text-[#9A5B13] hover:bg-[#F5E9D6] text-xs font-medium cursor-pointer disabled:opacity-60"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Biên nhận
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
