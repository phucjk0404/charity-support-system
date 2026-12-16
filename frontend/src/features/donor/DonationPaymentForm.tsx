import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  Check,
  CreditCard,
  Smartphone,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PaymentMethod, PaymentQrCode } from './PaymentQrCode';
import {
  donationApi,
  DonationDetailDTO,
  extractDonationApiError,
  hasRealDonationJwt,
  InitiateDonationResponse,
  isDonationBackendUnreachable,
} from '../../api/donation.api';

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
    bankName: 'VNPay',
    accountNumber: 'VNPAY-KNYT-2026',
    accountName: 'TO CHUC KET NOI YEU THUONG',
  },
  MOMO: {
    name: 'Ví điện tử MoMo',
    bankName: 'MoMo Tổ chức',
    accountNumber: '0901 112 233',
    accountName: 'QUY KET NOI YEU THUONG',
  },
};

export const DonationPaymentForm: React.FC = () => {
  const { txnId } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { donations, campaigns, pendingPaymentDonation, completePaymentCallback, pushToast } = useAppStore();

  const initiatedState = (location.state as { initiated?: InitiateDonationResponse } | null)?.initiated;
  const initialMethod = (searchParams.get('method') as PaymentMethod) || 'VIETQR';
  const [method, setMethod] = useState<PaymentMethod>(
    ['VIETQR', 'VNPAY', 'MOMO'].includes(initialMethod) ? initialMethod : 'VIETQR'
  );
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [apiDonation, setApiDonation] = useState<DonationDetailDTO | null>(
    initiatedState
      ? {
          donationId: initiatedState.donationId,
          campaignId: initiatedState.campaignId,
          campaignName: initiatedState.campaignName,
          donorAccountId: '',
          donorName: '',
          amount: Number(initiatedState.amount || 0),
          message: '',
          donatedAt: initiatedState.donatedAt,
          confirmed: false,
          transactionId: initiatedState.transactionId,
          paymentStatus: initiatedState.paymentStatus || 'PENDING',
          qrPayload: initiatedState.qrPayload,
        }
      : null
  );
  const [usingRealApi, setUsingRealApi] = useState(Boolean(initiatedState && hasRealDonationJwt()));
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    if (!txnId || !hasRealDonationJwt()) return;
    setLoading(true);
    void (async () => {
      try {
        const res = await donationApi.getByTransaction(txnId);
        if (!active) return;
        if (res.success && res.data) {
          setApiDonation(res.data);
          setUsingRealApi(true);
          if (res.data.amount > 0) {
            setWebhookAmountInput(String(res.data.amount));
          }
        }
      } catch (err) {
        if (!isDonationBackendUnreachable(err) && active) {
          setError(extractDonationApiError(err, 'Không thể tải thông tin phiên giao dịch.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [txnId]);

  const demoDonation =
    donations.find((d) => d.transactionId === txnId) || pendingPaymentDonation || donations[0];
  const donation: DonationDetailDTO | undefined = usingRealApi && apiDonation ? apiDonation : demoDonation;
  const campaign = campaigns.find((c) => c.campaignId === donation?.campaignId);

  const [webhookAmountInput, setWebhookAmountInput] = useState<string>(
    donation?.amount && donation.amount > 0 ? String(donation.amount) : '350000'
  );
  const resolvedWebhookAmount = Number(webhookAmountInput.replace(/[^\d]/g, '')) || 0;

  if (loading && !donation) {
    return (
      <div className="max-w-lg mx-auto bg-white p-8 rounded-xl border border-[#E5E7E2] text-center text-sm text-[#606B65] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
        Đang tải thông tin phiên thanh toán...
      </div>
    );
  }

  if (!donation) {
    return (
      <div className="max-w-lg mx-auto bg-white p-8 rounded-xl border border-[#E5E7E2] text-center space-y-3">
        <p className="text-sm text-[#606B65]">Không tìm thấy phiên giao dịch thanh toán.</p>
        <Link
          to="/donor/donate"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#174A3A] hover:underline"
        >
          Tạo giao dịch quyên góp mới
        </Link>
      </div>
    );
  }

  const gw = GATEWAY_INFO[method];
  const transferContent = `UNGHO ${donation.campaignId} ${donation.transactionId}`;
  const qrPayload = donation.qrPayload || `${method}|${gw.accountNumber}|${transferContent}`;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    pushToast({ type: 'info', title: `Đã sao chép ${label}` });
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleConfirm = async (outcome: 'SUCCESS' | 'PENDING_RETRY' | 'FAILED') => {
    setError('');
    if (outcome === 'SUCCESS' && resolvedWebhookAmount <= 0) {
      setError('Số tiền thanh toán xác nhận phải lớn hơn 0.');
      return;
    }

    if (usingRealApi && hasRealDonationJwt()) {
      setSubmitting(true);
      try {
        const res = await donationApi.simulateGatewayCallback({
          transactionId: donation.transactionId,
          amount: resolvedWebhookAmount,
          status: outcome,
        });
        if (res.success && res.data) {
          pushToast({
            type: outcome === 'SUCCESS' ? 'success' : outcome === 'FAILED' ? 'error' : 'info',
            title:
              outcome === 'SUCCESS'
                ? 'Đã xác nhận khoản quyên góp'
                : outcome === 'PENDING_RETRY'
                  ? 'Đã ghi nhận trạng thái chờ đối soát'
                  : 'Giao dịch đã được hủy',
            description: `Mã giao dịch: ${donation.transactionId}`,
          });
          navigate('/donor/history');
          return;
        }
      } catch (err) {
        if (!isDonationBackendUnreachable(err)) {
          setError(extractDonationApiError(err, 'Không thể cập nhật kết quả thanh toán.'));
          setSubmitting(false);
          return;
        }
      } finally {
        setSubmitting(false);
      }
    }

    completePaymentCallback(donation.transactionId, outcome, resolvedWebhookAmount);
    navigate('/donor/history');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/donor/donate"
            className="inline-flex items-center gap-1.5 text-sm text-[#606B65] hover:text-[#174A3A] mb-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại chọn chiến dịch
          </Link>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
            Hoàn tất chuyển khoản quyên góp
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FBF5EC] border border-[#E8D5BA] text-[#9A5B13] text-xs font-medium tabular-nums">
          <Clock className="w-4 h-4" />
          Mã QR có hiệu lực trong {mins}:{secs}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-sm text-[#A62C2B] flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        {/* Clean Channel Bar */}
        <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#202722]">{gw.name}</p>
            <p className="text-xs text-[#606B65]">Kết nối bảo mật • Đối soát tự động vào sổ quỹ chiến dịch</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white border border-[#E5E7E2]">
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  method === tab.id
                    ? 'bg-[#174A3A] text-white'
                    : 'text-[#606B65] hover:text-[#202722]'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* QR & Account Information */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 flex flex-col items-center">
            <PaymentQrCode value={qrPayload} method={method} size={212} />
            <p className="text-xs text-[#606B65] mt-3 text-center leading-relaxed max-w-[240px]">
              Mã QR đã đính kèm sẵn nội dung giao dịch. Bạn có thể nhập số tiền tùy tâm trực tiếp trên ứng dụng ngân hàng.
            </p>
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5E7E2]">
              <div>
                <p className="text-xs text-[#606B65]">Số tiền dự kiến</p>
                <p className="font-editorial text-2xl font-semibold text-[#174A3A] tabular-nums mt-0.5">
                  {donation.amount > 0 ? formatVND(donation.amount) : 'Tùy tâm khi chuyển khoản'}
                </p>
              </div>
              <StatusBadge status={donation.paymentStatus} />
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
                <dt className="text-[#606B65]">Chiến dịch thụ hưởng</dt>
                <dd className="font-medium text-[#202722] text-right">
                  {donation.campaignName || campaign?.campaignName || donation.campaignId}
                </dd>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
                <dt className="text-[#606B65]">Ngân hàng / Kênh nhận</dt>
                <dd className="font-medium text-[#202722] text-right">{gw.bankName}</dd>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-b border-[#F3F2EC]">
                <dt className="text-[#606B65]">Đơn vị thụ hưởng</dt>
                <dd className="font-medium text-[#202722] text-right">{gw.accountName}</dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F3F2EC]">
                <div>
                  <dt className="text-[#606B65]">Số tài khoản / Mã nhận</dt>
                  <dd className="font-mono font-semibold text-[#202722] mt-0.5">{gw.accountNumber}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('số tài khoản', gw.accountNumber.replace(/\s/g, ''))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-[#FAF9F6] hover:bg-[#EDF4F1] text-[#174A3A] font-medium cursor-pointer shrink-0"
                >
                  {copiedField === 'số tài khoản' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1E6F4E]" /> Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Sao chép
                    </>
                  )}
                </button>
              </div>

              <div className="p-3.5 rounded-lg bg-[#EDF4F1] border border-[#C9DDD4] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-[#174A3A] font-medium">Nội dung chuyển khoản (vui lòng giữ nguyên)</dt>
                  <dd className="font-mono font-semibold text-[#202722] mt-0.5 truncate">{transferContent}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('nội dung chuyển khoản', transferContent)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-white border border-[#C9DDD4] hover:bg-[#FAF9F6] text-[#174A3A] font-medium cursor-pointer shrink-0"
                >
                  {copiedField === 'nội dung chuyển khoản' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1E6F4E]" /> Đã chép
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

        {/* Payment Confirmation Controls */}
        <div className="px-6 py-5 bg-[#FAF9F6] border-t border-[#E5E7E2] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#202722]">
              <ShieldCheck className="w-4 h-4 text-[#174A3A]" />
              <span>Xác nhận kết quả chuyển khoản</span>
            </div>
            <span className="text-xs font-mono text-[#606B65]">Mã GD: {donation.transactionId}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label htmlFor="webhook-amt" className="text-xs font-medium text-[#606B65]">
              Số tiền đã chuyển (VND):
            </label>
            <input
              id="webhook-amt"
              type="text"
              inputMode="numeric"
              value={webhookAmountInput ? Number(webhookAmountInput).toLocaleString('vi-VN') : ''}
              onChange={(e) => setWebhookAmountInput(e.target.value.replace(/[^\d]/g, ''))}
              className="w-48 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white font-semibold text-[#202722] tabular-nums focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm('SUCCESS')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-xs sm:text-sm transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Tôi đã chuyển khoản
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm('PENDING_RETRY')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-[#E8D5BA] bg-[#FBF5EC] hover:bg-[#F5E9D6] disabled:opacity-60 text-[#9A5B13] font-medium text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              Đánh dấu chờ đối soát
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm('FAILED')}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-[#E8C8C8] bg-white hover:bg-[#FBF1F1] disabled:opacity-60 text-[#A62C2B] font-medium text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              Hủy giao dịch
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
