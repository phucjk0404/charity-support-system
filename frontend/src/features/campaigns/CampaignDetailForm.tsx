import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Users,
  HandHelping,
  LifeBuoy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  campaignApi,
  CampaignDetailDTO,
  extractCampaignApiError,
  isBackendUnreachableError,
} from '../../api/campaign.api';
import { calcPercent, formatDate, formatDateTime, formatVND } from '../../utils/format';
import {
  getCampaignImage,
  getDaysRemainingLabel,
  ORGANIZATION_NAME,
} from '../../utils/campaignMedia';
import { StatusBadge } from '../../components/StatusBadge';

export const CampaignDetailForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { campaigns: demoCampaigns, donations: demoDonations, expenses: demoExpenses } = useAppStore();

  const [campaign, setCampaign] = useState<CampaignDetailDTO | null>(null);
  const [ledgerTab, setLedgerTab] = useState<'DONATIONS' | 'EXPENSES'>('DONATIONS');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const buildDemoDetail = useCallback(
    (campaignId: string): CampaignDetailDTO | null => {
      const found = demoCampaigns.find((c) => c.campaignId === campaignId);
      if (!found) return null;
      const campDonations = demoDonations
        .filter((d) => d.campaignId === found.campaignId && d.confirmed)
        .map((d) => ({
          donationId: d.donationId,
          donorName: d.donorName,
          amount: d.amount,
          message: d.message || null,
          donatedAt: d.donatedAt,
        }));
      const campExpenses = demoExpenses
        .filter((e) => e.campaignId === found.campaignId)
        .map((e) => ({
          expenseId: e.expenseId,
          amount: e.amount,
          purpose: e.purpose,
          recordedAt: e.recordedAt,
          recordedBy: e.recordedBy,
        }));
      const totalSpent = campExpenses.reduce((s, e) => s + e.amount, 0);
      return {
        ...found,
        progressPercent: calcPercent(found.collectedAmount, found.targetAmount),
        remainingVolunteerSlots: Math.max(0, found.maxVolunteers - found.approvedVolunteers),
        totalSpent,
        confirmedDonationCount: campDonations.length,
        donations: campDonations,
        expenses: campExpenses,
      };
    },
    [demoCampaigns, demoDonations, demoExpenses]
  );

  const loadDetail = useCallback(async () => {
    if (!id) {
      setCampaign(null);
      setError('Mã chiến dịch không hợp lệ.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await campaignApi.getDetail(id);
      setCampaign(res.data || null);
    } catch (err) {
      if (isBackendUnreachableError(err)) {
        const demo = buildDemoDetail(id);
        if (demo) {
          setCampaign(demo);
        } else {
          setCampaign(null);
          setError(`Không tìm thấy chiến dịch "${id}".`);
        }
      } else {
        setCampaign(null);
        setError(extractCampaignApiError(err, 'Không thể tải thông tin chiến dịch.'));
      }
    } finally {
      setLoading(false);
    }
  }, [id, buildDemoDetail]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7E2] p-14 text-center text-[#606B65] flex flex-col items-center gap-3">
        <Loader2 className="w-6 h-6 text-[#174A3A] animate-spin" />
        <p className="text-sm">Đang tải thông tin chiến dịch...</p>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="space-y-4">
        <Link
          to="/campaigns"
          className="inline-flex items-center gap-1.5 text-sm text-[#606B65] hover:text-[#174A3A]"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách chiến dịch
        </Link>
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-10 text-center space-y-3">
          <AlertCircle className="w-7 h-7 text-[#A62C2B] mx-auto" />
          <h1 className="text-lg font-semibold text-[#202722]">Không tìm thấy chiến dịch</h1>
          <p className="text-sm text-[#606B65]">{error || 'Chiến dịch không tồn tại hoặc đã được lưu trữ.'}</p>
          <Link
            to="/campaigns"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors"
          >
            Xem danh sách chiến dịch
          </Link>
        </div>
      </div>
    );
  }

  const campDonations = campaign.donations || [];
  const campExpenses = campaign.expenses || [];
  const totalSpent = campaign.totalSpent ?? campExpenses.reduce((s, e) => s + e.amount, 0);
  const pct = campaign.progressPercent ?? calcPercent(campaign.collectedAmount, campaign.targetAmount);
  const coverSrc = getCampaignImage(campaign.campaignId, campaign.category);
  const timeLeft = getDaysRemainingLabel(campaign.endDate, campaign.status);
  const isEnded = campaign.status !== 'OPEN';
  const remainingSlots = Math.max(0, campaign.maxVolunteers - campaign.approvedVolunteers);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/campaigns"
          className="inline-flex items-center gap-1.5 text-sm text-[#606B65] hover:text-[#174A3A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Tất cả chiến dịch
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 cols — Editorial Story & Public Ledger */}
        <div className="lg:col-span-8 space-y-8">
          <article className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
            <img
              src={coverSrc}
              alt={campaign.campaignName}
              className="w-full aspect-[16/9] object-cover block bg-[#F3F2EC]"
            />

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-medium text-[#174A3A]">{campaign.category}</span>
                  <span className="text-[#E5E7E2]">•</span>
                  <StatusBadge status={campaign.status} />
                </div>

                <h1 className="font-editorial text-2xl sm:text-[32px] font-medium text-[#202722] leading-[1.28]">
                  {campaign.campaignName}
                </h1>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#606B65] pt-1">
                  <span>Đơn vị tổ chức: <strong className="font-medium text-[#202722]">{ORGANIZATION_NAME}</strong></span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {campaign.location}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" /> {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" /> {timeLeft}
                  </span>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E5E7E2] space-y-3">
                <h2 className="text-base font-semibold text-[#202722]">Câu chuyện &amp; Mục tiêu hỗ trợ</h2>
                <p className="text-[15px] text-[#202722]/90 leading-[1.7] whitespace-pre-line">
                  {campaign.description}
                </p>
              </div>

              <div className="pt-6 border-t border-[#E5E7E2] grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs font-medium text-[#606B65]">Đối tượng thụ hưởng</p>
                  <p className="text-[#202722] mt-1 leading-relaxed">{campaign.targetBeneficiaryGroup}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-[#606B65]">Lực lượng tình nguyện viên</p>
                  <p className="text-[#202722] mt-1 tabular-nums flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#174A3A]" />
                    {campaign.approvedVolunteers} / {campaign.maxVolunteers} tình nguyện viên đã tham gia
                    {campaign.acceptingVolunteers && remainingSlots > 0 ? ` (còn ${remainingSlots} vị trí)` : ''}
                  </p>
                </div>
              </div>
            </div>
          </article>

          {/* Transparent Financial Ledger */}
          <section className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E5E7E2] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#202722]">Sao kê minh bạch tài chính</h2>
                <p className="text-xs text-[#606B65] mt-0.5 tabular-nums">
                  Đã tiếp nhận {formatVND(campaign.collectedAmount)} • Đã giải ngân {formatVND(totalSpent)}
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-[#E5E7E2] bg-[#FAF9F6] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setLedgerTab('DONATIONS')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer tabular-nums ${
                    ledgerTab === 'DONATIONS'
                      ? 'bg-white text-[#174A3A] shadow-sm'
                      : 'text-[#606B65] hover:text-[#202722]'
                  }`}
                >
                  Đóng góp ({campDonations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerTab('EXPENSES')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer tabular-nums ${
                    ledgerTab === 'EXPENSES'
                      ? 'bg-white text-[#174A3A] shadow-sm'
                      : 'text-[#606B65] hover:text-[#202722]'
                  }`}
                >
                  Giải ngân ({campExpenses.length})
                </button>
              </div>
            </div>

            {ledgerTab === 'DONATIONS' ? (
              campDonations.length === 0 ? (
                <p className="p-8 text-sm text-[#606B65] text-center">
                  Chưa có khoản đóng góp nào được ghi nhận cho chiến dịch này.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7E2]">
                  {campDonations.map((d) => (
                    <div key={d.donationId} className="px-6 py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#202722] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1E6F4E] shrink-0" />
                          {d.donorName}
                        </p>
                        {d.message && (
                          <p className="text-xs text-[#606B65] mt-1 leading-relaxed">“{d.message}”</p>
                        )}
                        <p className="text-[11px] text-[#606B65] mt-1 tabular-nums">
                          {formatDateTime(d.donatedAt)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#174A3A] tabular-nums shrink-0">
                        +{formatVND(d.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )
            ) : campExpenses.length === 0 ? (
              <p className="p-8 text-sm text-[#606B65] text-center">
                Chưa có khoản giải ngân nào phát sinh trong chiến dịch này.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E7E2]">
                {campExpenses.map((e) => (
                  <div key={e.expenseId} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#202722]">{e.purpose}</p>
                      <p className="text-xs text-[#606B65] mt-1 tabular-nums">
                        Người hạch toán: {e.recordedBy} • {formatDateTime(e.recordedAt)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#A62C2B] tabular-nums shrink-0">
                      -{formatVND(e.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols — Sticky Support & Action Box */}
        <aside className="lg:col-span-4">
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-6 sticky top-24 space-y-5">
            <div>
              <p className="text-xs text-[#606B65]">Đã quyên góp được</p>
              <p className="text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">
                {formatVND(campaign.collectedAmount)}
              </p>
              <div className="w-full h-2 rounded-full bg-[#ECEBE5] overflow-hidden mt-3">
                <div
                  className="h-full bg-[#174A3A] rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#606B65] mt-2 tabular-nums">
                <span>Mục tiêu {formatVND(campaign.targetAmount)}</span>
                <span className="font-medium text-[#202722]">{pct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3.5 border-y border-[#E5E7E2] text-xs">
              <div>
                <p className="text-[#606B65]">Lượt đóng góp</p>
                <p className="font-semibold text-[#202722] mt-0.5 tabular-nums">
                  {campaign.confirmedDonationCount ?? campDonations.length} lượt
                </p>
              </div>
              <div>
                <p className="text-[#606B65]">Thời gian</p>
                <p className="font-semibold text-[#202722] mt-0.5 tabular-nums">{timeLeft}</p>
              </div>
            </div>

            {isEnded ? (
              <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] text-xs text-[#606B65] flex items-start gap-2">
                <Lock className="w-4 h-4 text-[#606B65] shrink-0 mt-0.5" />
                <span>
                  Chiến dịch đã kết thúc tiếp nhận đóng góp và đăng ký mới. Toàn bộ sao kê vẫn được công khai để đối chiếu.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {campaign.acceptingDonations && (
                  <Link
                    to={`/donor/donate?campaignId=${campaign.campaignId}`}
                    className="w-full inline-flex items-center justify-center py-3 px-4 rounded-lg bg-[#C65D32] hover:bg-[#A94B25] text-white font-medium text-sm transition-colors"
                  >
                    Quyên góp cho chiến dịch này
                  </Link>
                )}

                {campaign.acceptingVolunteers && (
                  <Link
                    to={`/volunteer/register?campaignId=${campaign.campaignId}`}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#174A3A] text-[#174A3A] hover:bg-[#F1F6F4] font-medium text-sm transition-colors"
                  >
                    <HandHelping className="w-4 h-4" />
                    Đăng ký làm tình nguyện viên
                  </Link>
                )}

                {campaign.acceptingSupportRequests && (
                  <Link
                    to={`/beneficiary/request?campaignId=${campaign.campaignId}`}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#E5E7E2] text-[#202722] hover:bg-[#FAF9F6] font-medium text-sm transition-colors"
                  >
                    <LifeBuoy className="w-4 h-4" />
                    Gửi hồ sơ nhận hỗ trợ
                  </Link>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-[#E5E7E2] flex items-start gap-2 text-xs text-[#606B65] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#174A3A] shrink-0 mt-0.5" />
              <span>
                Khoản đóng góp không thu phí nền tảng và được cập nhật trực tiếp vào sổ quỹ công khai của chiến dịch.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
