import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Heart,
  ShieldCheck,
  ArrowRight,
  QrCode,
  CreditCard,
  Smartphone,
  Copy,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Campaign } from '../../types/domain';
import { formatVND } from '../../utils/format';
import { PaymentMethod, PaymentQrCode } from './PaymentQrCode';
import { generateIdempotencyKey } from '../../api/restHttpsClient';
import {
  donationApi,
  extractDonationApiError,
  hasRealDonationJwt,
  isDonationBackendUnreachable,
} from '../../api/donation.api';

const PAYMENT_METHODS: { id: PaymentMethod; title: string; icon: React.ReactNode }[] = [
  { id: 'VIETQR', title: 'VietQR Ngân hàng', icon: <QrCode className="w-4 h-4" /> },
  { id: 'VNPAY', title: 'VNPay-QR', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'MOMO', title: 'Ví MoMo QR', icon: <Smartphone className="w-4 h-4" /> },
];

const SAMPLE_BANK: Record<PaymentMethod, { channel: string; accountNo: string; accountName: string }> = {
  VIETQR: {
    channel: 'MB Bank — VietQR 24/7',
    accountNo: '2026 8888 9999',
    accountName: 'QUY TU THIEN KET NOI YEU THUONG',
  },
  VNPAY: {
    channel: 'Cổng thanh toán VNPay-QR',
    accountNo: 'VNPAY-KNYT-2026',
    accountName: 'TO CHUC KET NOI YEU THUONG',
  },
  MOMO: {
    channel: 'Ví MoMo Merchant',
    accountNo: '0901 112 233',
    accountName: 'QUY KET NOI YEU THUONG',
  },
};

/** DonationForm — Presentation Form (UC 2.5: Thực hiện quyên góp qua mã QR) */
export const DonationForm: React.FC = () => {
  const { campaigns: demoCampaigns, initiateDonation, pushToast } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [apiCampaigns, setApiCampaigns] = useState<Campaign[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const demoOpenCampaigns = demoCampaigns.filter((c) => c.status === 'OPEN' && c.acceptingDonations);
  const openCampaigns = usingRealApi && apiCampaigns ? apiCampaigns : demoOpenCampaigns;

  const [campaignId, setCampaignId] = useState(
    searchParams.get('campaignId') || demoOpenCampaigns[0]?.campaignId || ''
  );
  const [method, setMethod] = useState<PaymentMethod>('VIETQR');
  const [expectedAmount, setExpectedAmount] = useState<string>('');
  const [message, setMessage] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey('DON'));

  useEffect(() => {
    let active = true;
    if (!hasRealDonationJwt()) return;
    void (async () => {
      try {
        const res = await donationApi.listOpenCampaigns();
        if (!active || !res.success || !Array.isArray(res.data)) return;
        setApiCampaigns(res.data);
        setUsingRealApi(true);
        const paramId = searchParams.get('campaignId');
        if (paramId && res.data.some((c) => c.campaignId === paramId)) {
          setCampaignId(paramId);
        } else if (res.data.length > 0 && !res.data.some((c) => c.campaignId === campaignId)) {
          setCampaignId(res.data[0].campaignId);
        }
      } catch (err) {
        if (!isDonationBackendUnreachable(err) && active) {
          setError(extractDonationApiError(err));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [searchParams]);

  const selectedCamp = openCampaigns.find((c) => c.campaignId === campaignId);
  const bank = SAMPLE_BANK[method];
  const transferNote = `UNGHO ${campaignId || 'CMP'}`;
  const sampleQrValue = `${method}|${bank.accountNo}|${transferNote}`;

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    pushToast({ type: 'info', title: `Đã sao chép ${label}` });
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!campaignId) {
      setError('Vui lòng chọn chiến dịch quyên góp.');
      return;
    }

    const parsedAmount = expectedAmount.trim()
      ? Number(expectedAmount.replace(/[^\d]/g, ''))
      : undefined;
    if (parsedAmount !== undefined && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      setError('Số tiền quyên góp dự kiến phải lớn hơn 0.');
      return;
    }

    if (hasRealDonationJwt()) {
      setSubmitting(true);
      try {
        const res = await donationApi.initiate(
          {
            campaignId,
            ...(parsedAmount ? { amount: parsedAmount } : {}),
            message: message.trim() || undefined,
          },
          idempotencyKeyRef.current
        );
        if (res.success && res.data) {
          idempotencyKeyRef.current = generateIdempotencyKey('DON');
          pushToast({
            type: 'success',
            title: 'Đã khởi tạo phiên quyên góp QR',
            description: `Mã giao dịch: ${res.data.transactionId}`,
          });
          navigate(`/donor/payment/${res.data.transactionId}?method=${method}`, {
            state: { initiated: res.data },
          });
          return;
        }
      } catch (err) {
        if (!isDonationBackendUnreachable(err)) {
          setError(extractDonationApiError(err, 'Không thể khởi tạo phiên quyên góp.'));
          setSubmitting(false);
          return;
        }
      } finally {
        setSubmitting(false);
      }
    }

    // Fallback offline/demo
    const don = initiateDonation(campaignId, parsedAmount || 0, message.trim());
    if (don) {
      navigate(`/donor/payment/${don.transactionId}?method=${method}`);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-cta-50 text-cta-700 text-xs font-semibold mb-2">
            DonationForm — UC 2.5
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Thực hiện quyên góp qua mã QR</h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn chiến dịch, quét mã QR bên dưới và nhập số tiền tùy tâm trực tiếp trên ứng dụng Ngân hàng / VNPay / MoMo.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
            usingRealApi
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {usingRealApi ? 'API thật + Idempotency-Key' : 'Chế độ Demo cục bộ'}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Khối QR */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-primary-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-cyan-300" />
              <div>
                <p className="font-heading text-sm font-bold">Mã QR Quyên Góp Trực Tuyến</p>
                <p className="text-xs text-cyan-200">{bank.channel}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    method === m.id
                      ? 'bg-cta-500 text-white shadow-sm'
                      : 'bg-primary-800 text-cyan-100 hover:bg-primary-700'
                  }`}
                >
                  {m.icon}
                  {m.title}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 flex flex-col items-center">
              <PaymentQrCode value={sampleQrValue} method={method} size={208} />
            </div>

            <div className="md:col-span-7 space-y-3.5">
              <div>
                <label htmlFor="don-campaign" className="block text-xs font-semibold text-slate-700 mb-1">
                  Chiến dịch thụ hưởng *
                </label>
                <select
                  id="don-campaign"
                  required
                  value={campaignId}
                  onChange={(e) => {
                    setCampaignId(e.target.value);
                    idempotencyKeyRef.current = generateIdempotencyKey('DON');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                >
                  {openCampaigns.length === 0 ? (
                    <option value="">Hiện không có chiến dịch nào đang mở quyên góp</option>
                  ) : (
                    openCampaigns.map((c) => (
                      <option key={c.campaignId} value={c.campaignId}>
                        {c.campaignName} ({c.location})
                      </option>
                    ))
                  )}
                </select>
                {selectedCamp && (
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Đã tiếp nhận:{' '}
                    <strong className="text-primary-800">{formatVND(selectedCamp.collectedAmount)}</strong> /{' '}
                    {formatVND(selectedCamp.targetAmount)}
                  </p>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="min-w-0">
                    <p className="text-slate-500">Số tài khoản / Mã nhận</p>
                    <p className="font-mono font-bold text-slate-900 truncate">{bank.accountNo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('số tài khoản', bank.accountNo.replace(/\s/g, ''))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-primary-50 text-primary-700 text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    {copiedField === 'số tài khoản' ? (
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

                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-slate-500">Đơn vị thụ hưởng</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{bank.accountName}</p>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-primary-50/70 border border-primary-100">
                  <div className="min-w-0">
                    <p className="text-primary-800 font-semibold">Nội dung chuyển khoản</p>
                    <p className="font-mono font-bold text-primary-950 truncate">{transferNote}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('nội dung chuyển khoản', transferNote)}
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
              </div>
            </div>
          </div>
        </section>

        {/* Số tiền dự kiến (tùy chọn) & Lời nhắn */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div>
            <label htmlFor="don-amount" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Số tiền quyên góp dự kiến (VND — tùy chọn, có thể để trống và nhập trên app ngân hàng)
            </label>
            <input
              id="don-amount"
              type="text"
              inputMode="numeric"
              value={expectedAmount ? Number(expectedAmount).toLocaleString('vi-VN') : ''}
              onChange={(e) => {
                setExpectedAmount(e.target.value.replace(/[^\d]/g, ''));
                idempotencyKeyRef.current = generateIdempotencyKey('DON');
              }}
              placeholder="VD: 500.000 (hoặc để trống để tùy tâm trên app)"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-primary-900 tabular-nums focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
            />
          </div>

          <div>
            <label htmlFor="don-message" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Lời nhắn yêu thương (tùy chọn)
            </label>
            <textarea
              id="don-message"
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                idempotencyKeyRef.current = generateIdempotencyKey('DON');
              }}
              placeholder="Gửi lời chúc tốt đẹp đến các hoàn cảnh khó khăn..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100 flex items-start gap-2.5 text-xs text-primary-900">
            <ShieldCheck className="w-4 h-4 text-primary-600 shrink-0 mt-0.5" />
            <span>
              Sau khi khởi tạo phiên giao dịch qua <code>IPaymentSystem</code>, cổng thanh toán sẽ gửi Webhook có chữ ký <code>HMAC-SHA256</code> để đối soát ACID và cộng vào quỹ chiến dịch với khóa lạc quan <code>@Version</code>.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || !campaignId}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-cta-500 hover:bg-cta-600 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Heart className="w-4 h-4" />}
            <span>Tạo mã QR giao dịch &amp; Tiến hành đối soát</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </form>
    </div>
  );
};
