import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  ArrowLeft,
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
  { id: 'MOMO', title: 'Ví MoMo', icon: <Smartphone className="w-4 h-4" /> },
];

const QUICK_AMOUNTS = [100000, 200000, 500000, 1000000];

const SAMPLE_BANK: Record<PaymentMethod, { channel: string; accountNo: string; accountName: string }> = {
  VIETQR: {
    channel: 'MB Bank — Chuyển khoản nhanh 24/7',
    accountNo: '2026 8888 9999',
    accountName: 'QUY TU THIEN KET NOI YEU THUONG',
  },
  VNPAY: {
    channel: 'Cổng thanh toán VNPay-QR',
    accountNo: 'VNPAY-KNYT-2026',
    accountName: 'TO CHUC KET NOI YEU THUONG',
  },
  MOMO: {
    channel: 'Ví MoMo Tổ chức',
    accountNo: '0901 112 233',
    accountName: 'QUY KET NOI YEU THUONG',
  },
};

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

  const progressPct =
    selectedCamp && selectedCamp.targetAmount > 0
      ? Math.min(100, Math.round((selectedCamp.collectedAmount / selectedCamp.targetAmount) * 100))
      : 0;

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
            title: 'Đã tạo mã giao dịch quyên góp',
            description: `Mã giao dịch: ${res.data.transactionId}`,
          });
          navigate(`/donor/payment/${res.data.transactionId}?method=${method}`, {
            state: { initiated: res.data },
          });
          return;
        }
      } catch (err) {
        if (!isDonationBackendUnreachable(err)) {
          setError(extractDonationApiError(err, 'Không thể khởi tạo giao dịch quyên góp.'));
          setSubmitting(false);
          return;
        }
      } finally {
        setSubmitting(false);
      }
    }

    const don = initiateDonation(campaignId, parsedAmount || 0, message.trim());
    if (don) {
      navigate(`/donor/payment/${don.transactionId}?method=${method}`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <Link
          to={campaignId ? `/campaigns/${campaignId}` : '/campaigns'}
          className="inline-flex items-center gap-1.5 text-sm text-[#606B65] hover:text-[#174A3A] mb-3 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách chiến dịch
        </Link>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
          Đóng góp cho chiến dịch
        </h1>
        <p className="text-sm sm:text-base text-[#606B65] mt-1.5 max-w-2xl">
          Mọi khoản đóng góp đều được chuyển thẳng về tài khoản chuyên biệt của quỹ, không thu phí nền tảng và công khai sao kê theo từng chiến dịch.
        </p>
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

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Donation Details */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#E5E7E2] p-6 space-y-5">
          <div>
            <label htmlFor="don-campaign" className="block text-sm font-medium text-[#202722] mb-1.5">
              Chiến dịch thụ hưởng <span className="text-[#A62C2B]">*</span>
            </label>
            <select
              id="don-campaign"
              required
              value={campaignId}
              onChange={(e) => {
                setCampaignId(e.target.value);
                idempotencyKeyRef.current = generateIdempotencyKey('DON');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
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
              <div className="mt-3 pt-3 border-t border-[#E5E7E2] space-y-2">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[#606B65]">Tiến độ hiện tại</span>
                  <span className="tabular-nums text-[#202722]">
                    <strong className="font-semibold text-[#174A3A]">
                      {formatVND(selectedCamp.collectedAmount)}
                    </strong>{' '}
                    / {formatVND(selectedCamp.targetAmount)} ({progressPct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#ECEEE9] overflow-hidden">
                  <div
                    className="h-full bg-[#174A3A] rounded-full transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="don-amount" className="block text-sm font-medium text-[#202722] mb-1.5">
              Số tiền dự kiến đóng góp (VND)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
              {QUICK_AMOUNTS.map((amt) => {
                const active = expectedAmount === String(amt);
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setExpectedAmount(active ? '' : String(amt));
                      idempotencyKeyRef.current = generateIdempotencyKey('DON');
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-[#174A3A] bg-[#EDF4F1] text-[#174A3A]'
                        : 'border-[#E5E7E2] bg-[#FAF9F6] text-[#202722] hover:border-[#C9DDD4]'
                    }`}
                  >
                    {amt.toLocaleString('vi-VN')} đ
                  </button>
                );
              })}
            </div>
            <input
              id="don-amount"
              type="text"
              inputMode="numeric"
              value={expectedAmount ? Number(expectedAmount).toLocaleString('vi-VN') : ''}
              onChange={(e) => {
                setExpectedAmount(e.target.value.replace(/[^\d]/g, ''));
                idempotencyKeyRef.current = generateIdempotencyKey('DON');
              }}
              placeholder="Nhập số tiền tùy tâm hoặc để trống để nhập trên ứng dụng ngân hàng"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm font-semibold text-[#202722] tabular-nums focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <div>
            <label htmlFor="don-message" className="block text-sm font-medium text-[#202722] mb-1.5">
              Lời nhắn gửi tới chương trình <span className="text-[#606B65] font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              id="don-message"
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                idempotencyKeyRef.current = generateIdempotencyKey('DON');
              }}
              placeholder="Gửi lời động viên đến bà con và các em nhỏ..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <div className="pt-2 border-t border-[#E5E7E2] flex items-start gap-2.5 text-xs text-[#606B65] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#174A3A] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#202722] font-medium">0 đ phí nền tảng.</strong> 100% số tiền sau khi đối soát với ngân hàng được ghi nhận công khai vào sổ thu của chiến dịch và cấp chứng từ điện tử trong mục Lịch sử quyên góp.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || !campaignId}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#C65D32] hover:bg-[#A94B25] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Heart className="w-4 h-4" />}
            <span>Tạo mã QR giao dịch &amp; Tiếp tục</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* Right: Channel & Account Preview */}
        <aside className="lg:col-span-5 bg-white rounded-xl border border-[#E5E7E2] p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#606B65] uppercase tracking-wide mb-2.5">
              Phương thức chuyển khoản
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#F3F2EC] border border-[#E5E7E2]">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    method === m.id
                      ? 'bg-white text-[#174A3A] shadow-xs border border-[#E5E7E2]'
                      : 'text-[#606B65] hover:text-[#202722]'
                  }`}
                >
                  {m.icon}
                  <span className="truncate">{m.id === 'VIETQR' ? 'VietQR' : m.id === 'VNPAY' ? 'VNPay' : 'MoMo'}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-[#606B65] mt-2">{bank.channel}</p>
          </div>

          <div className="flex justify-center">
            <PaymentQrCode value={sampleQrValue} method={method} size={184} />
          </div>

          <dl className="space-y-2.5 text-xs pt-2 border-t border-[#E5E7E2]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <dt className="text-[#606B65]">Số tài khoản tiếp nhận</dt>
                <dd className="font-mono font-semibold text-[#202722] mt-0.5 truncate">{bank.accountNo}</dd>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('số tài khoản', bank.accountNo.replace(/\s/g, ''))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-[#FAF9F6] hover:bg-[#EDF4F1] text-[#174A3A] text-xs font-medium cursor-pointer shrink-0"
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

            <div>
              <dt className="text-[#606B65]">Đơn vị thụ hưởng</dt>
              <dd className="font-medium text-[#202722] mt-0.5">{bank.accountName}</dd>
            </div>

            <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
              <div className="min-w-0">
                <dt className="text-[#606B65]">Nội dung chuyển khoản mẫu</dt>
                <dd className="font-mono font-semibold text-[#174A3A] mt-0.5 truncate">{transferNote}</dd>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('nội dung chuyển khoản', transferNote)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] text-[#174A3A] text-xs font-medium cursor-pointer shrink-0"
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
        </aside>
      </form>
    </div>
  );
};
