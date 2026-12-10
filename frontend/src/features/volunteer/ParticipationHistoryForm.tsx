import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, MapPin, Eye, X, Calendar, Loader2, Database, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  volunteerApi,
  VolunteerParticipationDetailDTO,
} from '../../api/volunteer.api';
import { formatDate, formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

/** ParticipationHistoryForm — Presentation Form (UC 2.9: Xem lịch sử tham gia tình nguyện & chi tiết) */
export const ParticipationHistoryForm: React.FC = () => {
  const { currentUser, volunteerParticipations, volunteerRegistrations, campaigns } = useAppStore();
  const useRealApi = hasRealBackendJwt();

  const [items, setItems] = useState<VolunteerParticipationDetailDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<VolunteerParticipationDetailDTO | null>(null);

  useEffect(() => {
    if (!useRealApi) {
      const demo = (
        currentUser
          ? volunteerParticipations.filter((p) => p.volunteerId === currentUser.accountId)
          : volunteerParticipations
      ).map((p) => {
        const camp = campaigns.find((c) => c.campaignId === p.campaignId);
        const reg = volunteerRegistrations.find((r) => r.registrationId === p.registrationId);
        return {
          participationId: p.participationId,
          registrationId: p.registrationId,
          campaignId: p.campaignId,
          campaignName: camp?.campaignName || p.campaignId,
          campaignLocation: camp?.location || '—',
          campaignStartDate: camp?.startDate || null,
          campaignEndDate: camp?.endDate || null,
          approvedAt: p.approvedAt,
          participationStatus: p.participationStatus,
          note: reg?.note || null,
        } satisfies VolunteerParticipationDetailDTO;
      });
      setItems(demo);
      return;
    }

    let cancelled = false;
    setLoading(true);
    volunteerApi
      .myParticipations()
      .then((res) => {
        if (!cancelled) setItems(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, 'Không thể tải lịch sử tham gia tình nguyện.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [useRealApi, currentUser, volunteerParticipations, volunteerRegistrations, campaigns]);

  const completedCount = items.filter((p) => p.participationStatus === 'COMPLETED').length;

  const handleSelectDetail = async (part: VolunteerParticipationDetailDTO) => {
    setSelectedDetail(part);
    if (!useRealApi) return;
    try {
      const res = await volunteerApi.getParticipationDetail(part.participationId);
      if (res.data) setSelectedDetail(res.data);
    } catch {
      // Giữ dữ liệu hiện có trong modal
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            ParticipationHistoryForm — UC 2.9
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Lịch sử tham gia hoạt động tình nguyện
          </h1>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            useRealApi
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          {useRealApi ? 'Kết nối API thật' : 'Chế độ Demo UI'}
        </span>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng số chiến dịch tham gia</p>
            <p className="font-heading text-2xl font-bold text-primary-900 tabular-nums">{items.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Hoạt động đã hoàn thành</p>
            <p className="font-heading text-2xl font-bold text-emerald-700 tabular-nums">{completedCount}</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
          Đang tải lịch sử tham gia...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Bạn chưa có hoạt động tình nguyện nào được phê duyệt tham gia.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <th className="py-3.5 px-4">Mã tham gia</th>
                  <th className="py-3.5 px-4">Chiến dịch</th>
                  <th className="py-3.5 px-4">Địa điểm</th>
                  <th className="py-3.5 px-4">Ngày duyệt</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => (
                  <tr key={p.participationId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{p.participationId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{p.campaignName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-primary-600" />
                        {p.campaignLocation || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{formatDate(p.approvedAt)}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.participationStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleSelectDetail(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal chi tiết chứng nhận tham gia (showDetail — biểu đồ lớp UC 2.9) */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="part-detail-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-primary-50 border-b border-primary-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-primary-700" />
                <div>
                  <p className="text-[11px] font-semibold text-primary-700">Chi tiết lịch sử tham gia — UC 2.9</p>
                  <h2 id="part-detail-title" className="font-heading text-base font-bold text-primary-900">
                    {selectedDetail.participationId}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Đóng"
                className="p-1 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-slate-900">{selectedDetail.campaignName}</h3>
                <StatusBadge status={selectedDetail.participationStatus} />
              </div>

              <dl className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Mã đơn đăng ký gốc</dt>
                  <dd className="font-mono font-semibold text-slate-900">{selectedDetail.registrationId}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Địa điểm triển khai</dt>
                  <dd className="font-semibold text-slate-900">{selectedDetail.campaignLocation || '—'}</dd>
                </div>
                {selectedDetail.campaignStartDate && selectedDetail.campaignEndDate && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-primary-600" /> Thời gian chiến dịch
                    </dt>
                    <dd className="text-slate-800">
                      {formatDate(selectedDetail.campaignStartDate)} – {formatDate(selectedDetail.campaignEndDate)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Thời điểm được phê duyệt</dt>
                  <dd className="text-slate-800">{formatDateTime(selectedDetail.approvedAt)}</dd>
                </div>
              </dl>

              {selectedDetail.note && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-700 mb-0.5">Ghi chú đăng ký</p>
                  <p className="text-slate-600 italic">{selectedDetail.note}</p>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
