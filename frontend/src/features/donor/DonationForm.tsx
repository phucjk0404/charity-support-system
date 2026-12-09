import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, ShieldCheck, ArrowRight, QrCode, CreditCard, Smartphone, Copy, Check } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatVND } from '../../utils/format';
import { PaymentMethod, PaymentQrCode } from './PaymentQrCode';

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

/** DonationForm — Presentation Form (UC 2.5: Thực hiện quyên góp qua mã QR — nhập số tiền trực tiếp trên app ngân hàng/ví) */
export const DonationForm: React.FC = () => {
  const { campaigns, initiateDonation, pushToast } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const openCampaigns = campaigns.filter((c) => c.status === 'OPEN' && c.acceptingDonations);
  const initialCampId = searchParams.get('campaignId') || openCampaigns[0]?.campaignId || '';

  const [campaignId, setCampaignId] = useState(initialCampId);
  const [method, setMethod] = useState<PaymentMethod>('VIETQR');
  const [message, setMessage] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const selectedCamp = campaigns.find((c) => c.campaignId === campaignId);
  const bank = SAMPLE_BANK[method];
  const transferNote = `UNGHO ${campaignId || 'CMP'}`;
  const sampleQrValue = `${method}|${bank.accountNo}|${transferNote}`;

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    pushToast({ type: 'info', title: `Đã sao chép ${label}` });
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignId) {
      pushToast({ type: 'error', title: 'Vui lòng chọn chiến dịch quyên góp.' });
      return;
    }
    // Số tiền thực tế sẽ được Cổng thanh toán (Webhook) trả về sau khi Nhà hảo tâm quét QR và chuyển khoản
    const don = initiateDonation(campaignId, 0, message.trim());
    if (don) {
      navigate(`/donor/payment/${don.transactionId}?method=${method}`);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-cta-50 text-cta-700 text-xs font-semibold mb-2">
          DonationForm — UC 2.5
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Thực hiện quyên góp qua mã QR</h1>
        <p className="text-sm text-slate-600 mt-1">
          Chọn chiến dịch, quét mã QR bên dưới và nhập số tiền tùy tâm trực tiếp trên ứng dụng Ngân hàng / VNPay / MoMo.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Khối QR đẩy lên trên cùng */}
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
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                >
                  {openCampaigns.map((c) => (
                    <option key={c.campaignId} value={c.campaignId}>
                      {c.campaignName} ({c.location})
                    </option>
                  ))}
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

        {/* Lời nhắn & Xác nhận đối soát */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div>
            <label htmlFor="don-message" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Lời nhắn yêu thương (tùy chọn)
            </label>
            <textarea
              id="don-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Gửi lời chúc tốt đẹp đến các hoàn cảnh khó khăn..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100 flex items-start gap-2.5 text-xs text-primary-900">
            <ShieldCheck className="w-4 h-4 text-primary-600 shrink-0 mt-0.5" />
            <span>
              Sau khi quét mã QR và chuyển khoản với số tiền tùy tâm trên ứng dụng ngân hàng/ví, Cổng thanh toán (<code>IPaymentSystem</code>) sẽ tự động gửi Webhook đối soát ACID và cộng vào quỹ chiến dịch.
            </span>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-cta-500 hover:bg-cta-600 text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer"
          >
            <Heart className="w-4 h-4" />
            <span>Tôi đã quét mã QR — Kiểm tra &amp; Đối soát giao dịch</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </form>
    </div>
  );
};
