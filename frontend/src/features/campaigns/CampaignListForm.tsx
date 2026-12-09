import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Users, Calendar, ArrowRight, Heart, ShieldCheck, TrendingUp } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { calcPercent, formatDate, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { CampaignSearchForm } from './CampaignSearchForm';

/** CampaignListForm — Presentation Form (UC 2.4: Hiển thị danh sách chiến dịch) */
export const CampaignListForm: React.FC = () => {
  const { campaigns, donations, expenses } = useAppStore();
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  const categories = useMemo(
    () => Array.from(new Set(campaigns.map((c) => c.category))),
    [campaigns]
  );

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (category !== 'ALL' && c.category !== category) return false;
      if (status !== 'ALL' && c.status !== status) return false;
      if (
        q &&
        !`${c.campaignName} ${c.location} ${c.targetBeneficiaryGroup} ${c.description}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [campaigns, keyword, category, status]);

  const totalCollected = campaigns.reduce((s, c) => s + c.collectedAmount, 0);
  const totalDisbursed = expenses.reduce((s, e) => s + e.amount, 0);
  const totalVolunteers = campaigns.reduce((s, c) => s + c.approvedVolunteers, 0);

  return (
    <div className="space-y-6">
      {/* Impact & Transparency Hero (Chống anti-pattern No impact data / Hidden financials) */}
      <section className="rounded-2xl bg-gradient-to-br from-primary-900 via-primary-800 to-cyan-700 text-white p-6 sm:p-8 shadow-sm">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-cyan-100 text-xs font-semibold mb-3">
            <ShieldCheck className="w-4 h-4" />
            100% Sao kê thu – chi công khai & đối soát theo từng chiến dịch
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
            <p className="text-[11px] text-cyan-200 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> {donations.length} giao dịch quyên góp ghi nhận
            </p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <p className="text-xs text-cyan-100 font-medium">Đã giải ngân minh bạch</p>
            <p className="text-xl sm:text-2xl font-heading font-bold mt-1 tabular-nums">
              {formatVND(totalDisbursed)}
            </p>
            <p className="text-[11px] text-cyan-200 mt-1">Có chứng từ & báo cáo kế toán đối soát</p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <p className="text-xs text-cyan-100 font-medium">Tình nguyện viên đồng hành</p>
            <p className="text-xl sm:text-2xl font-heading font-bold mt-1 tabular-nums">
              {totalVolunteers} thành viên
            </p>
            <p className="text-[11px] text-cyan-200 mt-1">Trên {campaigns.length} chiến dịch toàn quốc</p>
          </div>
        </div>
      </section>

      {/* Search Form (UC 2.4) */}
      <CampaignSearchForm
        keyword={keyword}
        category={category}
        status={status}
        categories={categories}
        onKeywordChange={setKeyword}
        onCategoryChange={setCategory}
        onStatusChange={setStatus}
        onReset={() => {
          setKeyword('');
          setCategory('ALL');
          setStatus('ALL');
        }}
      />

      {/* Campaign Grid */}
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold text-primary-900">
          Danh sách chiến dịch ({filtered.length})
        </h2>
        <span className="text-xs text-slate-500">CampaignListForm — UC 2.4</span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          Không tìm thấy chiến dịch phù hợp với điều kiện lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => {
            const pct = calcPercent(c.collectedAmount, c.targetAmount);
            return (
              <article
                key={c.campaignId}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-primary-200 transition-all duration-200 flex flex-col overflow-hidden"
              >
                <div className={`h-28 bg-gradient-to-r ${c.coverGradient} p-4 flex flex-col justify-between text-white`}>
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
                    className="font-heading text-base font-bold text-slate-900 hover:text-primary-700 line-clamp-2 leading-snug"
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
