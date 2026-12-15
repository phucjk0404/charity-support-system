import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  CheckCircle2,
  WifiOff,
  XCircle,
  Lock,
  Copy,
  Check,
  Clock,
  CreditCard,
  Smartphone,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PaymentMethod, PaymentQrCode } from './PaymentQrCode';

const GATEWAY_INFO: Record<
  PaymentMethod,
  { name: string; bankName: string; accountNumber: string; accountName: string }
> = {
  VIETQR: {
    name: 'VietQR Ngân hàng 24/7',
    bankName: 'MB Bank (Ngân hàng TMCP Quân Đội)',
    accountNumber: '2026 8888 9999',
    accountName: 'QUY TU THIEN KET NOI YEU THUONG',
  },
  VNPAY: {
    name: 'Cổng thanh toán VNPay-QR',
    bankName: 'VNPay Merchant Gateway',
    accountNumber: 'VNPAY-KNYT-2026',
    accountName: 'TO CHUC KET NOI YEU THUONG',
  },
  MOMO: {
    name: 'Ví điện tử MoMo QR',
    bankName: 'MoMo Business Merchant',
    accountNumber: '0901 112 233',
    accountName: 'QUY KET NOI YEU THUONG',
  },
};

/** DonationPaymentForm — Presentation Form (UC 2.18: Thanh toán trực tuyến qua IPaymentSystem + QR) */
export const DonationPaymentForm: React.FC = () => {
  const { txnId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { donations, campaigns, pendingPaymentDonation, completePaymentCallback, pushToast } = useAppStore();

  const initialMethod = (searchParams.get('method') as PaymentMethod) || 'VIETQR';
  const [method, setMethod] = useState<PaymentMethod>(
    ['VIETQR', 'VNPAY', 'MOMO'].includes(initialMethod) ? initialMethod : 'VIETQR'
  );
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const donation =
    donations.find((d) => d.transactionId === txnId) || pendingPaymentDonation || donations[0];
  const campaign = campaigns.find((c) => c.campaignId === donation?.campaignId);
  const [webhookAmountInput, setWebhookAmountInput] = useState<string>(
    donation?.amount && donation.amount > 0 ? String(donation.amount) : '350000'
  );
  const resolvedWebhookAmount = Number(webhookAmountInput.replace(/[^\d]/g, '')) || 0;

  if (!donation) {
    return (
      <div className="max-w-lg mx-auto bg-white p-8 rounded-2xl border border-slate-200 text-center">
        <p className="text-sm text-slate-600">Không tìm thấy phiên giao dịch thanh toán.</p>
      </div>
    );
  }

  const gw = GATEWAY_INFO[method];
  const transferContent = `UNGHO ${donation.campaignId} ${donation.transactionId}`;
  const qrPayload = `${method}|${gw.accountNumber}|${transferContent}`;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    pushToast({ type: 'info', title: `Đã sao chép ${label}` });
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSimulate = (outcome: 'SUCCESS' | 'PENDING_RETRY' | 'FAILED') => {
    if (outcome === 'SUCCESS' && resolvedWebhookAmount <= 0) {
      pushToast({ type: 'error', title: 'Số tiền thanh toán xác nhận phải lớn hơn 0.' });
      return;
    }
    completePaymentCallback(donation.transactionId, outcome, resolvedWebhookAmount);
    navigate('/donor/history');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            DonationPaymentForm — UC 2.18 (IPaymentSystem &amp; QR Gateway)
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Quét mã QR để hoàn tất quyên góp
          </h1>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold tabular-nums">
          <Clock className="w-4 h-4" />
          Hết hạn sau: {mins}:{secs}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header Bar */}
        <div className="bg-primary-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-6 h-6 text-cyan-300" />
            <div>
              <p className="font-heading font-bold text-base">{gw.name}</p>
              <p className="text-xs text-cyan-200">HTTPS/TLS 1.2+ • Ký xác thực HMAC-SHA256 • Đối soát tự động</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'VIETQR', label: 'VietQR', icon: <QrCode className="w-3.5 h-3.5" /> },
                { id: 'VNPAY', label: 'VNPay', icon: <CreditCard className="w-3.5 h-3.5" /> },
                { id: 'MOMO', label: 'MoMo', icon: <Smartphone className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMethod(tab.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  method === tab.id
                    ? 'bg-cta-500 text-white'
                    : 'bg-primary-800 text-cyan-100 hover:bg-primary-700'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* QR + Transfer Details Grid */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Left: Dynamic QR */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <PaymentQrCode value={qrPayload} method={method} size={212} />
            <p className="text-[11px] text-slate-500 mt-2.5 text-center leading-relaxed">
              Mã QR đã điền sẵn <strong>tài khoản nhận</strong> và <strong>nội dung chuyển khoản</strong>. Nhập số tiền tùy tâm trên app ngân hàng/ví và không sửa nội dung để tự động xác nhận.
            </p>
          </div>

          {/* Right: Transaction & Bank info */}
          <div className="md:col-span-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Số tiền từ Cổng thanh toán (tùy tâm trên app)</p>
                <p className="font-heading text-xl font-bold text-cta-600 tabular-nums mt-0.5">
                  {donation.amount > 0 ? formatVND(donation.amount) : 'Chờ Webhook báo số tiền'}
                </p>
              </div>
              <StatusBadge status={donation.paymentStatus} />
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <dt className="text-slate-500">Chiến dịch thụ hưởng</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {campaign?.campaignName || donation.campaignId}
                </dd>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <dt className="text-slate-500">Ngân hàng / Kênh</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">{gw.bankName}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <dt className="text-slate-500">Số tài khoản / Mã nhận</dt>
                    <dd className="font-mono font-bold text-slate-900 mt-0.5 truncate">{gw.accountNumber}</dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('số tài khoản', gw.accountNumber.replace(/\s/g, ''))}
                    className="p-1.5 rounded-lg hover:bg-white text-primary-700 cursor-pointer shrink-0"
                    title="Sao chép số tài khoản"
                  >
                    {copiedField === 'số tài khoản' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-primary-50/70 border border-primary-100 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <dt className="text-primary-800 font-semibold">Nội dung chuyển khoản (bắt buộc đúng mã)</dt>
                  <dd className="font-mono font-bold text-primary-950 mt-0.5 truncate">{transferContent}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('nội dung chuyển khoản', transferContent)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-primary-200 hover:bg-primary-100 text-primary-800 text-[11px] font-semibold cursor-pointer shrink-0"
                >
                  {copiedField === 'nội dung chuyển khoản' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Sao chép
                    </>
                  )}
                </button>
              </div>
            </dl>
          </div>
        </div>

        {/* Webhook Simulation Controls for Demo */}
        <div className="px-6 py-5 bg-slate-50 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-primary-600" />
              Mô phỏng phản hồi Webhook từ Cổng thanh toán sau khi quét QR (Demo OOAD):
            </p>
            <span className="text-[11px] font-mono text-slate-500">transactionId: {donation.transactionId}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="webhook-amt" className="font-medium text-slate-600">
              Số tiền Webhook báo về (VND):
            </label>
            <input
              id="webhook-amt"
              type="text"
              inputMode="numeric"
              value={webhookAmountInput ? Number(webhookAmountInput).toLocaleString('vi-VN') : ''}
              onChange={(e) => setWebhookAmountInput(e.target.value.replace(/[^\d]/g, ''))}
              className="w-44 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-primary-900 tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => handleSimulate('SUCCESS')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Đã quét &amp; Thanh toán xong (SUCCESS)
            </button>
            <button
              type="button"
              onClick={() => handleSimulate('PENDING_RETRY')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-xs transition-colors cursor-pointer"
            >
              <WifiOff className="w-4 h-4" />
              Giả lập mất mạng (PENDING_RETRY)
            </button>
            <button
              type="button"
              onClick={() => handleSimulate('FAILED')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              Hủy / Thất bại (FAILED)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
