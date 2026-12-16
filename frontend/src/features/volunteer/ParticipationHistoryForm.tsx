import React, { useEffect, useState } from 'react';
import { Award, MapPin, Eye, X, Calendar, Loader2, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  volunteerApi,
  VolunteerParticipationDetailDTO,
} from '../../api/volunteer.api';
import { formatDate, formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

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
      // Keep current detail
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
          Lịch sử tham gia tình nguyện
        </h1>
        <p className="text-sm text-[#606B65] mt-1">
          Tổng hợp các chương trình bạn đã được tiếp nhận và hoàn thành đồng hành.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-sm text-[#A62C2B] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7E2] max-w-2xl">
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Tổng chiến dịch đã tham gia</p>
          <p className="font-editorial text-2xl font-semibold text-[#202722] mt-1 tabular-nums">{items.length}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Hoạt động đã hoàn thành</p>
          <p className="font-editorial text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">{completedCount}</p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 flex items-center justify-center gap-2 text-sm text-[#606B65]">
          <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
          Đang tải lịch sử tham gia...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65]">
          Bạn chưa có hoạt động tình nguyện nào được phê duyệt tham gia.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                  <th className="py-3.5 px-4">Mã tham gia</th>
                  <th className="py-3.5 px-4">Chiến dịch</th>
                  <th className="py-3.5 px-4">Địa điểm</th>
                  <th className="py-3.5 px-4">Ngày duyệt</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E2]">
                {items.map((p) => (
                  <tr key={p.participationId} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#606B65]">{p.participationId}</td>
                    <td className="py-3.5 px-4 font-medium text-[#202722]">{p.campaignName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#606B65]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#174A3A]" />
                        {p.campaignLocation || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#606B65] tabular-nums">{formatDate(p.approvedAt)}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.participationStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleSelectDetail(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] cursor-pointer"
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

      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="part-detail-title"
        >
          <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Award className="w-4 h-4 text-[#174A3A]" />
                <div>
                  <p className="text-xs text-[#606B65]">Xác nhận tham gia tình nguyện</p>
                  <h2 id="part-detail-title" className="font-editorial text-lg font-semibold text-[#202722]">
                    {selectedDetail.participationId}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#202722]">{selectedDetail.campaignName}</h3>
                <StatusBadge status={selectedDetail.participationStatus} />
              </div>

              <dl className="space-y-2.5 pt-3 border-t border-[#E5E7E2]">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Mã đơn đăng ký gốc</dt>
                  <dd className="font-mono font-medium text-[#202722]">{selectedDetail.registrationId}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Địa điểm triển khai</dt>
                  <dd className="font-medium text-[#202722]">{selectedDetail.campaignLocation || '—'}</dd>
                </div>
                {selectedDetail.campaignStartDate && selectedDetail.campaignEndDate && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#606B65] inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#174A3A]" /> Thời gian chiến dịch
                    </dt>
                    <dd className="text-[#202722] tabular-nums">
                      {formatDate(selectedDetail.campaignStartDate)} – {formatDate(selectedDetail.campaignEndDate)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Thời điểm phê duyệt</dt>
                  <dd className="text-[#202722] tabular-nums">{formatDateTime(selectedDetail.approvedAt)}</dd>
                </div>
              </dl>

              {selectedDetail.note && (
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
                  <p className="font-medium text-[#202722] mb-1">Ghi chú đăng ký</p>
                  <p className="text-[#606B65] leading-relaxed">{selectedDetail.note}</p>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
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
