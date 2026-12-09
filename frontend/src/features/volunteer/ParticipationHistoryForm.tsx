import React from 'react';
import { Award, Clock, MapPin } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatDate } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** ParticipationHistoryForm — Presentation Form (UC 2.9: Xem lịch sử tham gia tình nguyện) */
export const ParticipationHistoryForm: React.FC = () => {
  const { currentUser, volunteerParticipations, campaigns } = useAppStore();
  const list = currentUser
    ? volunteerParticipations.filter((p) => p.volunteerId === currentUser.accountId)
    : volunteerParticipations;

  const totalHours = list.reduce((s, p) => s + p.hoursContributed, 0);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          ParticipationHistoryForm — UC 2.9
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Lịch sử tham gia hoạt động tình nguyện</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Chiến dịch đã tham gia</p>
            <p className="font-heading text-2xl font-bold text-primary-900 tabular-nums">{list.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng số giờ đóng góp ghi nhận</p>
            <p className="font-heading text-2xl font-bold text-emerald-700 tabular-nums">{totalHours} giờ</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Mã tham gia</th>
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4">Địa điểm</th>
                <th className="py-3.5 px-4">Ngày duyệt</th>
                <th className="py-3.5 px-4 text-right">Giờ đóng góp</th>
                <th className="py-3.5 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((p) => {
                const camp = campaigns.find((c) => c.campaignId === p.campaignId);
                return (
                  <tr key={p.participationId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{p.participationId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {camp?.campaignName || p.campaignId}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-primary-600" />
                        {camp?.location || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{formatDate(p.approvedAt)}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-primary-900 tabular-nums">
                      {p.hoursContributed} giờ
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.participationStatus} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
