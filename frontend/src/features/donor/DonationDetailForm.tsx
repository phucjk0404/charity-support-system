import React from 'react';
import { X, CheckCircle2, FileText, Clock, XCircle } from 'lucide-react';
import { Donation, Campaign } from '../../types/domain';
import { formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

interface DonationDetailFormProps {
  donation: Donation;
  campaign?: Campaign;
  campaignName?: string;
  onClose: () => void;
}

export const DonationDetailForm: React.FC<DonationDetailFormProps> = ({
  donation,
  campaign,
  campaignName,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-detail-title"
    >
      <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
        <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#174A3A]" />
            <h2 id="donation-detail-title" className="font-editorial text-lg font-semibold text-[#202722]">
              Biên nhận đóng góp
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          <div className="text-center py-4 px-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
            <p className="text-xs text-[#606B65]">Số tiền đóng góp</p>
            <p className="font-editorial text-3xl font-semibold text-[#174A3A] mt-1 tabular-nums">
              {formatVND(donation.amount)}
            </p>
            <div className="mt-2.5">
              <StatusBadge status={donation.paymentStatus} />
            </div>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
              <dt className="text-[#606B65]">Mã biên nhận</dt>
              <dd className="font-mono font-semibold text-[#202722]">{donation.donationId}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
              <dt className="text-[#606B65]">Mã giao dịch thanh toán</dt>
              <dd className="font-mono font-semibold text-[#202722]">{donation.transactionId}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
              <dt className="text-[#606B65]">Chiến dịch thụ hưởng</dt>
              <dd className="font-medium text-[#202722] text-right">
                {campaignName || campaign?.campaignName || donation.campaignId}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
              <dt className="text-[#606B65]">Nhà hảo tâm</dt>
              <dd className="font-medium text-[#202722]">{donation.donorName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
              <dt className="text-[#606B65]">Thời điểm ghi nhận</dt>
              <dd className="text-[#202722] tabular-nums">{formatDateTime(donation.donatedAt)}</dd>
            </div>
            <div className="pt-1.5">
              <dt className="text-[#606B65] mb-1">Lời nhắn kèm theo</dt>
              <dd className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] text-[#202722] leading-relaxed">
                {donation.message || 'Không có lời nhắn kèm theo.'}
              </dd>
            </div>
          </dl>

          <div
            className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 leading-relaxed ${
              donation.confirmed
                ? 'bg-[#EDF6F1] border-[#CBE3D6] text-[#1E6F4E]'
                : donation.paymentStatus === 'FAILED'
                  ? 'bg-[#FBF1F1] border-[#E8C8C8] text-[#A62C2B]'
                  : 'bg-[#FBF5EC] border-[#E8D5BA] text-[#9A5B13]'
            }`}
          >
            {donation.confirmed ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : donation.paymentStatus === 'FAILED' ? (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {donation.confirmed
                ? 'Khoản đóng góp đã được đối soát thành công và ghi nhận vào sổ quỹ công khai của chiến dịch.'
                : donation.paymentStatus === 'FAILED'
                  ? 'Giao dịch không thành công hoặc đã hủy nên chưa được cộng vào quỹ chiến dịch.'
                  : 'Giao dịch đang chờ hệ thống đối soát lại với ngân hàng.'}
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
          >
            Đóng biên nhận
          </button>
        </div>
      </div>
    </div>
  );
};
