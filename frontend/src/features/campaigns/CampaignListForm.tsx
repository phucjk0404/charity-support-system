import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  ArrowRight,
  AlertCircle,
  SearchX,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  campaignApi,
  CampaignOverviewStatsDTO,
  CampaignSummaryDTO,
  extractCampaignApiError,
  isBackendUnreachableError,
} from '../../api/campaign.api';
import { useDebounce } from '../../hooks/useDebounce';
import { calcPercent, formatVND } from '../../utils/format';
import {
  getCampaignImage,
  getDaysRemainingLabel,
  HERO_COMMUNITY_IMAGE,
  ORGANIZATION_NAME,
} from '../../utils/campaignMedia';
import { StatusBadge } from '../../components/StatusBadge';
import { CampaignSearchForm } from './CampaignSearchForm';

export const CampaignListForm: React.FC = () => {
  const { campaigns: demoCampaigns, donations: demoDonations, expenses: demoExpenses } = useAppStore();

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const debouncedKeyword = useDebounce(keyword, 300);

  const [items, setItems] = useState<CampaignSummaryDTO[]>([]);
  const [overview, setOverview] = useState<CampaignOverviewStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filterDemoCampaigns = useCallback(
    (kw: string, cat: string, st: string): CampaignSummaryDTO[] => {
      const q = kw.trim().toLowerCase();
      return demoCampaigns
        .filter((c) => {
          if (cat !== 'ALL' && c.category !== cat) return false;
          if (st !== 'ALL' && c.status !== st) return false;
          if (
            q &&
            !`${c.campaignId} ${c.campaignName} ${c.location} ${c.targetBeneficiaryGroup} ${c.description}`
              .toLowerCase()
              .includes(q)
          ) {
            return false;
          }
          return true;
        })
        .map((c) => ({
          ...c,
          progressPercent: calcPercent(c.collectedAmount, c.targetAmount),
          remainingVolunteerSlots: Math.max(0, c.maxVolunteers - c.approvedVolunteers),
        }));
    },
    [demoCampaigns]
  );

  const buildDemoOverview = useCallback((): CampaignOverviewStatsDTO => {
    return {
      totalCollected: demoCampaigns.reduce((s, c) => s + c.collectedAmount, 0),
      totalDisbursed: demoExpenses.reduce((s, e) => s + e.amount, 0),
      totalConfirmedDonations: demoDonations.filter((d) => d.confirmed).length,
      totalApprovedVolunteers: demoCampaigns.reduce((s, c) => s + c.approvedVolunteers, 0),
      totalCampaigns: demoCampaigns.length,
      openCampaigns: demoCampaigns.filter((c) => c.status === 'OPEN').length,
      completedCampaigns: demoCampaigns.filter((c) => c.status === 'COMPLETED').length,
      closedCampaigns: demoCampaigns.filter((c) => c.status === 'CLOSED').length,
      categories: Array.from(new Set(demoCampaigns.map((c) => c.category))).sort(),
    };
  }, [demoCampaigns, demoDonations, demoExpenses]);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, ovRes] = await Promise.all([
        campaignApi.search({ keyword: debouncedKeyword, category, status }),
        campaignApi.getOverview(),
      ]);
      setItems(listRes.data || []);
      setOverview(ovRes.data || null);
    } catch (err) {
      if (isBackendUnreachableError(err)) {
        setItems(filterDemoCampaigns(debouncedKeyword, category, status));
        setOverview(buildDemoOverview());
      } else {
        setError(extractCampaignApiError(err, 'Không thể tải danh sách chiến dịch.'));
      }
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, category, status, filterDemoCampaigns, buildDemoOverview]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const categories = useMemo(() => {
    if (overview?.categories && overview.categories.length > 0) {
      return overview.categories;
    }
    return Array.from(new Set(items.map((c) => c.category))).sort();
  }, [overview, items]);

  const hasActiveFilter = Boolean(keyword.trim() || category !== 'ALL' || status !== 'ALL');

  const handleReset = () => {
    setKeyword('');
    setCategory('ALL');
    setStatus('ALL');
  };

  const totalCollected = overview?.totalCollected ?? 0;
  const totalDisbursed = overview?.totalDisbursed ?? 0;
  const totalConfirmedDonations = overview?.totalConfirmedDonations ?? 0;
  const totalVolunteers = overview?.totalApprovedVolunteers ?? 0;
  const totalCampaigns = overview?.totalCampaigns ?? items.length;
  const featuredOpen = items.find((c) => c.status === 'OPEN' && c.acceptingDonations);

  return (
    <div className="space-y-12">
      {/* Asymmetric Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium tracking-wide text-[#174A3A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>100% sao kê công khai theo từng chiến dịch</span>
          </p>

          <h1 className="font-editorial text-3xl sm:text-[38px] font-medium text-[#202722] leading-[1.24]">
            Mỗi đóng góp đều đến đúng người cần, rõ ràng đến từng chứng từ.
          </h1>

          <p className="text-[15px] sm:text-base text-[#606B65] leading-relaxed max-w-xl">
            Kết Nối Yêu Thương đồng hành cùng cộng đồng tại vùng cao, miền Trung và các bệnh viện nhi
            trên cả nước. Theo dõi trực tiếp tiến độ tiếp nhận quỹ, danh sách tình nguyện viên và lịch sử
            giải ngân ngay trên trang của từng chiến dịch.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={featuredOpen ? `/donor/donate?campaignId=${featuredOpen.campaignId}` : '/donor/donate'}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#C65D32] hover:bg-[#A94B25] text-white text-sm font-medium transition-colors"
            >
              Quyên góp ngay
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#danh-sach-chien-dich"
              className="inline-flex items-center px-5 py-3 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#F3F2EC] text-[#202722] text-sm font-medium transition-colors"
            >
              Xem các chiến dịch đang mở
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <figure className="overflow-hidden rounded-xl border border-[#E5E7E2] bg-white">
            <img
              src={HERO_COMMUNITY_IMAGE}
              alt="Tình nguyện viên trao áo ấm và sách vở cho học sinh vùng cao"
              className="w-full aspect-[4/3] object-cover block"
            />
            <figcaption className="px-4 py-2.5 text-xs text-[#606B65] border-t border-[#E5E7E2] flex items-center justify-between gap-2">
              <span>Hoạt động trao áo ấm &amp; đồ dùng học tập tại điểm trường vùng cao Tây Bắc</span>
              <span className="shrink-0 tabular-nums">{totalCampaigns} chiến dịch</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Financial Transparency Strip */}
      <section
        aria-label="Tổng quan minh bạch tài chính"
        className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7E2]"
      >
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Tổng quỹ đã tiếp nhận</p>
          <p className="text-xl font-semibold text-[#174A3A] mt-1 tabular-nums">
            {formatVND(totalCollected)}
          </p>
          <p className="text-xs text-[#606B65] mt-1 tabular-nums">
            Từ {totalConfirmedDonations} lượt đóng góp xác nhận
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Đã giải ngân có chứng từ</p>
          <p className="text-xl font-semibold text-[#202722] mt-1 tabular-nums">
            {formatVND(totalDisbursed)}
          </p>
          <p className="text-xs text-[#606B65] mt-1">Đối soát công khai bởi kế toán quỹ</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Tình nguyện viên tham gia</p>
          <p className="text-xl font-semibold text-[#202722] mt-1 tabular-nums">
            {totalVolunteers} người
          </p>
          <p className="text-xs text-[#606B65] mt-1">Hỗ trợ trực tiếp tại địa phương</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Chiến dịch đã &amp; đang triển khai</p>
          <p className="text-xl font-semibold text-[#202722] mt-1 tabular-nums">
            {totalCampaigns} chương trình
          </p>
          <p className="text-xs text-[#606B65] mt-1 tabular-nums">
            {overview?.openCampaigns ?? 0} đang tiếp nhận hỗ trợ
          </p>
        </div>
      </section>

      {/* Campaign Directory */}
      <section id="danh-sach-chien-dich" className="space-y-6 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#202722]">
              Các chiến dịch cộng đồng
            </h2>
            <p className="text-sm text-[#606B65] mt-1">
              Lựa chọn chương trình bạn quan tâm để xem chi tiết hoàn cảnh, tiến độ và sao kê thu chi.
            </p>
          </div>
          <p className="text-xs text-[#606B65] tabular-nums">
            Hiển thị {items.length} chiến dịch
          </p>
        </div>

        <CampaignSearchForm
          keyword={keyword}
          category={category}
          status={status}
          categories={categories}
          loading={loading}
          onKeywordChange={setKeyword}
          onCategoryChange={setCategory}
          onStatusChange={setStatus}
          onReset={handleReset}
        />

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 p-4 rounded-lg bg-[#FDF1F1] border border-[#EFCAC9] text-[#8E2322] text-sm"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={fetchCampaigns}
              className="px-3 py-1.5 rounded-md bg-white border border-[#EFCAC9] text-xs font-medium hover:bg-[#FAF9F6] cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {loading && items.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-[#ECEBE5]" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-[#ECEBE5] rounded w-3/4" />
                  <div className="h-3 bg-[#F3F2EC] rounded w-full" />
                  <div className="h-1.5 bg-[#F3F2EC] rounded w-full mt-5" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center space-y-3">
            <SearchX className="w-8 h-8 text-[#606B65] mx-auto" />
            <h3 className="text-base font-semibold text-[#202722]">
              {hasActiveFilter
                ? 'Không tìm thấy chiến dịch phù hợp'
                : 'Hiện chưa có chiến dịch nào được công bố'}
            </h3>
            <p className="text-sm text-[#606B65] max-w-md mx-auto">
              {hasActiveFilter
                ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc để xem toàn bộ chiến dịch.'
                : 'Các chương trình thiện nguyện mới sẽ được cập nhật sớm tại đây.'}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((c) => {
              const pct = c.progressPercent ?? calcPercent(c.collectedAmount, c.targetAmount);
              const coverSrc = getCampaignImage(c.campaignId, c.category);
              const timeLeft = getDaysRemainingLabel(c.endDate, c.status);

              return (
                <article
                  key={c.campaignId}
                  className="bg-white rounded-xl border border-[#E5E7E2] hover:border-[#C5DAD1] transition-colors duration-200 flex flex-col overflow-hidden"
                >
                  <Link to={`/campaigns/${c.campaignId}`} className="block relative overflow-hidden bg-[#F3F2EC]">
                    <img
                      src={coverSrc}
                      alt={c.campaignName}
                      loading="lazy"
                      className="w-full aspect-[16/10] object-cover block"
                    />
                  </Link>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-medium text-[#174A3A] truncate">{c.category}</span>
                      <StatusBadge status={c.status} />
                    </div>

                    <Link
                      to={`/campaigns/${c.campaignId}`}
                      className="text-base font-semibold text-[#202722] hover:text-[#174A3A] line-clamp-2 leading-snug transition-colors"
                    >
                      {c.campaignName}
                    </Link>

                    <p className="text-xs text-[#606B65] mt-1.5">{ORGANIZATION_NAME}</p>

                    <div className="flex items-center gap-3 mt-2.5 text-xs text-[#606B65]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{c.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {timeLeft}
                      </span>
                    </div>

                    {/* Progress */}
                    <div className="mt-auto pt-5 space-y-2">
                      <div className="w-full h-1.5 rounded-full bg-[#ECEBE5] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#174A3A] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#202722] tabular-nums">
                          {formatVND(c.collectedAmount)}
                        </span>
                        <span className="text-[#606B65] tabular-nums">{pct}%</span>
                      </div>
                      <p className="text-xs text-[#606B65] tabular-nums">
                        Mục tiêu {formatVND(c.targetAmount)}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 pt-4 border-t border-[#E5E7E2] flex items-center gap-2.5">
                      {c.status === 'OPEN' && c.acceptingDonations ? (
                        <Link
                          to={`/donor/donate?campaignId=${c.campaignId}`}
                          className="flex-1 inline-flex items-center justify-center px-3.5 py-2.5 rounded-lg bg-[#C65D32] hover:bg-[#A94B25] text-white text-xs font-medium transition-colors"
                        >
                          Quyên góp
                        </Link>
                      ) : null}
                      <Link
                        to={`/campaigns/${c.campaignId}`}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-[#202722] hover:bg-[#FAF9F6] text-xs font-medium transition-colors"
                      >
                        Xem chi tiết
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
