import React from 'react';
import { Receipt, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDateTime, formatVND } from '../../utils/format';

/** SupportHistoryForm — Presentation Form (UC 2.12: Xem lịch sử nhận hỗ trợ) */
export const SupportHistoryForm: React.FC = () => {
  const { currentUser, supportReceipts, campaigns } = useAppStore();
  const list = currentUser
    ? supportReceipts.filter((r) => r.beneficiaryId === currentUser.accountId)
    : supportReceipts;

  const totalReceived = list.reduce((s, r) => s + r.supportAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          SupportHistoryForm — UC 2.12
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Lịch sử nhận hỗ trợ & Chứng từ</h1>
      </div>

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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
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
                        {camp?.campaignName || r.campaignId}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        {formatVND(r.supportAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(r.receivedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{r.supportNote}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
