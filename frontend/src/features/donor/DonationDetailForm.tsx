import React from 'react';
import { X, CheckCircle2, FileText, ShieldCheck, XCircle } from 'lucide-react';
import { Donation, Campaign } from '../../types/domain';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

interface DonationDetailFormProps {
  donation: Donation;
  campaign?: Campaign;
  campaignName?: string;
  onClose: () => void;
}

/** DonationDetailForm — Presentation Form (UC 2.6: Chi tiết chứng từ quyên góp) */
export const DonationDetailForm: React.FC<DonationDetailFormProps> = ({
  donation,
  campaign,
  campaignName,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-detail-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-primary-50 border-b border-primary-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary-700" />
            <h2 id="donation-detail-title" className="font-heading text-base font-bold text-primary-900">
              Chứng từ quyên góp (DonationDetailForm)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1 rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="text-center py-3 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500">Số tiền đóng góp</p>
            <p className="font-heading text-2xl font-bold text-primary-900 mt-1 tabular-nums">
              {formatVND(donation.amount)}
            </p>
            <div className="mt-2">
              <StatusBadge status={donation.paymentStatus} />
            </div>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Mã khoản quyên góp</dt>
              <dd className="font-mono font-semibold text-slate-900">{donation.donationId}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Mã giao dịch cổng thanh toán</dt>
              <dd className="font-mono font-semibold text-slate-900">{donation.transactionId}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Chiến dịch</dt>
              <dd className="font-semibold text-slate-900 text-right">
                {campaignName || campaign?.campaignName || donation.campaignId}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Người quyên góp</dt>
              <dd className="font-semibold text-slate-900">{donation.donorName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Thời điểm thực hiện</dt>
              <dd className="text-slate-800">{formatDateTime(donation.donatedAt)}</dd>
            </div>
            <div className="py-1.5">
              <dt className="text-slate-500 mb-1">Lời nhắn</dt>
              <dd className="p-2.5 rounded-lg bg-slate-50 text-slate-700 italic">
                {donation.message || 'Không có lời nhắn kèm theo.'}
              </dd>
            </div>
          </dl>

          <div
            className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              donation.confirmed
                ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                : donation.paymentStatus === 'FAILED'
                  ? 'bg-red-50 border-red-100 text-red-800'
                  : 'bg-amber-50 border-amber-100 text-amber-800'
            }`}
          >
            {donation.confirmed ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : donation.paymentStatus === 'FAILED' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            )}
            <span>
              {donation.confirmed
                ? 'Đã đối soát thành công với Cổng thanh toán và ghi nhận vào sổ quỹ công khai.'
                : donation.paymentStatus === 'FAILED'
                  ? 'Giao dịch thanh toán thất bại hoặc đã hủy — không được cộng vào quỹ chiến dịch.'
                  : 'Giao dịch đang chờ đối soát lại từ hệ thống (RetryJob).'}
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
          >
            Đóng chứng từ
          </button>
        </div>
      </div>
    </div>
  );
};
