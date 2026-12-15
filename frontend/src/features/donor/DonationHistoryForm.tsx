import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, RefreshCw } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Donation } from '../../types/domain';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { DonationDetailForm } from './DonationDetailForm';

/** DonationHistoryForm — Presentation Form (UC 2.6: Xem lịch sử quyên góp) */
export const DonationHistoryForm: React.FC = () => {
  const { currentUser, donations, campaigns, completePaymentCallback } = useAppStore();
  const [selected, setSelected] = useState<Donation | null>(null);

  const myDonations = currentUser
    ? donations.filter((d) => d.donorAccountId === currentUser.accountId)
    : donations;

  const totalConfirmed = myDonations
    .filter((d) => d.confirmed)
    .reduce((sum, d) => sum + d.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            DonationHistoryForm — UC 2.6
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Lịch sử quyên góp của bạn</h1>
        </div>
        <Link
          to="/donor/donate"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cta-500 hover:bg-cta-600 text-white text-sm font-semibold transition-colors"
        >
          <Heart className="w-4 h-4" />
          Quyên góp thêm
        </Link>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Tổng tiền đã xác nhận</p>
          <p className="font-heading text-xl font-bold text-primary-900 mt-1 tabular-nums">
            {formatVND(totalConfirmed)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Tổng số lượt đóng góp</p>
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
              {myDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Bạn chưa có khoản quyên góp nào được ghi nhận.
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
                        {camp?.campaignName || d.campaignId}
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
                          onClick={() => completePaymentCallback(d.transactionId, 'SUCCESS')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Đối soát lại
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelected(d)}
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
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
};
