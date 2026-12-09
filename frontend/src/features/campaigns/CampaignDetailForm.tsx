import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Users,
  Heart,
  HandHelping,
  LifeBuoy,
  CheckCircle2,
  ReceiptText,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { calcPercent, formatDate, formatDateTime, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** CampaignDetailForm — Presentation Form (UC 2.4: Xem chi tiết chiến dịch) */
export const CampaignDetailForm: React.FC = () => {
  const { id } = useParams();
  const { campaigns, donations, expenses } = useAppStore();
  const campaign = campaigns.find((c) => c.campaignId === id) || campaigns[0];

  const campDonations = donations.filter((d) => d.campaignId === campaign.campaignId && d.confirmed);
  const campExpenses = expenses.filter((e) => e.campaignId === campaign.campaignId);
  const totalSpent = campExpenses.reduce((s, e) => s + e.amount, 0);
  const pct = calcPercent(campaign.collectedAmount, campaign.targetAmount);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link
          to="/campaigns"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách chiến dịch
        </Link>
        <span className="text-xs text-slate-500">CampaignDetailForm — {campaign.campaignId}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className={`p-6 sm:p-8 bg-gradient-to-r ${campaign.coverGradient} text-white`}>
              <div className="flex items-center gap-2 mb-3">
                <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
                  {campaign.category}
                </span>
                <StatusBadge status={campaign.status} />
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold leading-snug">
                {campaign.campaignName}
              </h1>
              <div className="flex flex-wrap gap-4 mt-4 text-xs text-cyan-50">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" /> {campaign.location}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" /> {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
                </span>
                <span className="flex items-center gap-1.5 tabular-nums">
                  <Users className="w-4 h-4" /> {campaign.approvedVolunteers}/{campaign.maxVolunteers} Tình nguyện viên
                </span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <h2 className="font-heading text-base font-bold text-primary-900 mb-1.5">
                  Mô tả mục tiêu & hoạt động
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">{campaign.description}</p>
              </div>
              <div className="p-4 rounded-xl bg-primary-50/70 border border-primary-100">
                <p className="text-xs font-semibold text-primary-900">Đối tượng thụ hưởng mục tiêu</p>
                <p className="text-sm text-slate-700 mt-0.5">{campaign.targetBeneficiaryGroup}</p>
              </div>
            </div>
          </div>

          {/* Transparent income & expense logs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-primary-900 flex items-center gap-2">
                <ReceiptText className="w-5 h-5 text-primary-600" />
                Sao kê minh bạch chiến dịch
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                Đã giải ngân: <strong className="text-slate-900">{formatVND(totalSpent)}</strong>
              </span>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Khoản chi đã hạch toán ({campExpenses.length})
              </h3>
              {campExpenses.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có khoản chi phát sinh.</p>
              ) : (
                <div className="space-y-2">
                  {campExpenses.map((e) => (
                    <div
                      key={e.expenseId}
                      className="flex items-start justify-between gap-4 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{e.purpose}</p>
                        <p className="text-slate-500 mt-0.5">
                          Ghi nhận bởi {e.recordedBy} • {formatDateTime(e.recordedAt)}
                        </p>
                      </div>
                      <span className="font-bold text-red-700 tabular-nums shrink-0">
                        -{formatVND(e.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Đóng góp gần nhất ({campDonations.length})
              </h3>
              {campDonations.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có khoản quyên góp xác nhận.</p>
              ) : (
                <div className="space-y-2">
                  {campDonations.map((d) => (
                    <div
                      key={d.donationId}
                      className="flex items-start justify-between gap-4 p-3 rounded-lg bg-emerald-50/40 border border-emerald-100 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {d.donorName}
                        </p>
                        {d.message && <p className="text-slate-600 mt-0.5 italic">"{d.message}"</p>}
                      </div>
                      <span className="font-bold text-emerald-700 tabular-nums shrink-0">
                        +{formatVND(d.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Sidebar Action Panel */}
        <aside className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm sticky top-24 space-y-5">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tiến độ gây quỹ</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1 tabular-nums">
                {formatVND(campaign.collectedAmount)}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                trên mục tiêu {formatVND(campaign.targetAmount)} ({pct}%)
              </p>
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden mt-3">
                <div className="h-full bg-primary-600 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="space-y-2.5">
              {campaign.status === 'OPEN' && campaign.acceptingDonations && (
                <Link
                  to={`/donor/donate?campaignId=${campaign.campaignId}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-cta-500 hover:bg-cta-600 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  <Heart className="w-4 h-4" />
                  Quyên góp cho chiến dịch này
                </Link>
              )}

              {campaign.status === 'OPEN' && campaign.acceptingVolunteers && (
                <Link
                  to={`/volunteer/register?campaignId=${campaign.campaignId}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-primary-600 text-primary-700 hover:bg-primary-50 font-semibold text-sm transition-colors"
                >
                  <HandHelping className="w-4 h-4" />
                  Đăng ký làm tình nguyện viên
                </Link>
              )}

              {campaign.status === 'OPEN' && campaign.acceptingSupportRequests && (
                <Link
                  to={`/beneficiary/request?campaignId=${campaign.campaignId}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-sm transition-colors"
                >
                  <LifeBuoy className="w-4 h-4" />
                  Gửi hồ sơ nhận hỗ trợ
                </Link>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
              <p>Phiên bản khóa lạc quan: <code className="text-slate-700">version = {campaign.version}</code></p>
              <p>Mã chiến dịch: <code className="text-slate-700">{campaign.campaignId}</code></p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
