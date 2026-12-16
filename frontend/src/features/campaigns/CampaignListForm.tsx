import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Users,
  Calendar,
  ArrowRight,
  Heart,
  ShieldCheck,
  TrendingUp,
  Database,
  RefreshCw,
  AlertCircle,
  SearchX,
  RotateCcw,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  campaignApi,
  CampaignOverviewStatsDTO,
  CampaignSummaryDTO,
  extractCampaignApiError,
  getCampaignGradient,
  isBackendUnreachableError,
} from '../../api/campaign.api';
import { useDebounce } from '../../hooks/useDebounce';
import { calcPercent, formatDate, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { CampaignSearchForm } from './CampaignSearchForm';

/** CampaignListForm — Presentation Form (UC 2.4: Hiển thị & tra cứu danh sách chiến dịch) */
export const CampaignListForm: React.FC = () => {
  const { campaigns: demoCampaigns, donations: demoDonations, expenses: demoExpenses } = useAppStore();

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const debouncedKeyword = useDebounce(keyword, 300);

  const [items, setItems] = useState<CampaignSummaryDTO[]>([]);
  const [overview, setOverview] = useState<CampaignOverviewStatsDTO | null>(null);
  const [sourceMode, setSourceMode] = useState<'API' | 'DEMO'>('API');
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
      setSourceMode('API');
    } catch (err) {
      if (isBackendUnreachableError(err)) {
        setSourceMode('DEMO');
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

  return (
    <div className="space-y-6">
      {/* Impact & Transparency Hero (Chống anti-pattern No impact data / Hidden financials) */}
      <section className="rounded-2xl bg-gradient-to-br from-primary-900 via-primary-800 to-cyan-700 text-white p-6 sm:p-8 shadow-sm">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-cyan-100 text-xs font-semibold mb-3">
            <ShieldCheck className="w-4 h-4" />
            100% Sao kê thu – chi công khai &amp; đối soát theo từng chiến dịch
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold leading-tight">
            Chung tay lan tỏa yêu thương đến những hoàn cảnh khó khăn
          </h1>
          <p className="text-cyan-100 text-sm sm:text-base mt-2 leading-relaxed">
            Kết nối Nhà hảo tâm, Tình nguyện viên và Người thụ hưởng trên một nền tảng minh bạch, theo dõi
            trực tiếp tiến độ gây quỹ và báo cáo tài chính.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <p className="text-xs text-cyan-100 font-medium">Tổng quỹ đã tiếp nhận</p>
            <p className="text-xl sm:text-2xl font-heading font-bold mt-1 tabular-nums">
              {formatVND(totalCollected)}
            </p>
            <p className="text-[11px] text-cyan-200 mt-1 flex items-center gap-1 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" /> {totalConfirmedDonations} giao dịch quyên góp đã xác nhận
            </p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <p className="text-xs text-cyan-100 font-medium">Đã giải ngân minh bạch</p>
            <p className="text-xl sm:text-2xl font-heading font-bold mt-1 tabular-nums">
              {formatVND(totalDisbursed)}
            </p>
            <p className="text-[11px] text-cyan-200 mt-1">Có chứng từ &amp; báo cáo kế toán đối soát</p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <p className="text-xs text-cyan-100 font-medium">Tình nguyện viên đồng hành</p>
            <p className="text-xl sm:text-2xl font-heading font-bold mt-1 tabular-nums">
              {totalVolunteers} thành viên
            </p>
            <p className="text-[11px] text-cyan-200 mt-1 tabular-nums">
              Trên {totalCampaigns} chiến dịch toàn quốc
            </p>
          </div>
        </div>
      </section>

      {/* Search Form (UC 2.4) */}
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

      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="font-heading text-lg font-bold text-primary-900">
            Danh sách chiến dịch ({items.length})
          </h2>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
              sourceMode === 'API'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <Database className="w-3 h-3" />
            {sourceMode === 'API' ? 'API thật' : 'Demo UI'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 hidden sm:inline">CampaignListForm — UC 2.4</span>
          <button
            type="button"
            onClick={fetchCampaigns}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={fetchCampaigns}
            className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Campaign Grid / Empty States */}
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse"
            >
              <div className="h-28 bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-2 bg-slate-100 rounded w-full mt-4" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <SearchX className="w-6 h-6" />
          </div>
          <h3 className="font-heading text-base font-bold text-slate-900">
            {hasActiveFilter
              ? 'Không tìm thấy chiến dịch phù hợp'
              : 'Hiện chưa có chiến dịch nào trong hệ thống'}
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {hasActiveFilter
              ? 'Không có chiến dịch nào khớp với từ khóa hoặc bộ lọc hiện tại. Vui lòng thay đổi tiêu chí hoặc đặt lại bộ lọc.'
              : 'Các chiến dịch từ thiện mới sẽ sớm được cập nhật tại đây.'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((c) => {
            const pct = c.progressPercent ?? calcPercent(c.collectedAmount, c.targetAmount);
            const gradient = getCampaignGradient(c.category, c.coverGradient);
            return (
              <article
                key={c.campaignId}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-primary-200 transition-all duration-200 flex flex-col overflow-hidden"
              >
                <div className={`h-28 bg-gradient-to-r ${gradient} p-4 flex flex-col justify-between text-white`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-semibold">
                      {c.category}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-white/90 font-medium flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {c.location}
                  </p>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <Link
                    to={`/campaigns/${c.campaignId}`}
                    className="font-heading text-base font-bold text-slate-900 hover:text-primary-700 line-clamp-2 leading-snug transition-colors"
                  >
                    {c.campaignName}
                  </Link>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">{c.description}</p>

                  {/* Progress bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-bold text-primary-800 tabular-nums">
                        {formatVND(c.collectedAmount)}
                      </span>
                      <span className="font-semibold text-primary-700 tabular-nums">{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Mục tiêu: {formatVND(c.targetAmount)}
                    </p>
                  </div>

                  {/* Meta */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-primary-600" />
                      {c.approvedVolunteers}/{c.maxVolunteers} TNV
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-primary-600" />
                      Đến {formatDate(c.endDate)}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex items-center gap-2">
                    {c.status === 'OPEN' && c.acceptingDonations ? (
                      <Link
                        to={`/donor/donate?campaignId=${c.campaignId}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cta-500 hover:bg-cta-600 text-white text-xs font-semibold transition-colors"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        Quyên góp ngay
                      </Link>
                    ) : null}
                    <Link
                      to={`/campaigns/${c.campaignId}`}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-primary-600 text-primary-700 hover:bg-primary-50 text-xs font-semibold transition-colors"
                    >
                      Chi tiết
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
