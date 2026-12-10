import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHelping, AlertCircle, Eye, X, MapPin, Calendar, Loader2, Database } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  volunteerApi,
  VolunteerRegistrationDetailDTO,
} from '../../api/volunteer.api';
import { formatDate, formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

type StatusTab = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

/** RegisteredCampaignListForm — Presentation Form (UC 2.8: Xem danh sách chiến dịch đã đăng ký & chi tiết) */
export const RegisteredCampaignListForm: React.FC = () => {
  const { currentUser, volunteerRegistrations, campaigns } = useAppStore();
  const useRealApi = hasRealBackendJwt();

  const [items, setItems] = useState<VolunteerRegistrationDetailDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [selectedDetail, setSelectedDetail] = useState<VolunteerRegistrationDetailDTO | null>(null);

  useEffect(() => {
    if (!useRealApi) {
      const demo = (
        currentUser
          ? volunteerRegistrations.filter((r) => r.volunteerId === currentUser.accountId)
          : volunteerRegistrations
      ).map((r) => {
        const camp = campaigns.find((c) => c.campaignId === r.campaignId);
        return {
          registrationId: r.registrationId,
          campaignId: r.campaignId,
          campaignName: camp?.campaignName || r.campaignId,
          campaignLocation: camp?.location || '',
          campaignStartDate: camp?.startDate || null,
          campaignEndDate: camp?.endDate || null,
          volunteerId: r.volunteerId,
          volunteerName: r.volunteerName,
          volunteerEmail: r.volunteerEmail,
          volunteerPhone: currentUser?.phoneNumber || '',
          skills: r.skills,
          availability: r.availability,
          note: r.note || null,
          registeredAt: r.registeredAt,
          reviewStatus: r.reviewStatus,
          reviewedAt: r.reviewedAt || null,
          reviewedBy: r.reviewedBy || null,
          rejectionReason: r.rejectionReason || null,
          version: r.version,
        } satisfies VolunteerRegistrationDetailDTO;
      });
      setItems(demo);
      return;
    }

    let cancelled = false;
    setLoading(true);
    volunteerApi
      .myRegistrations()
      .then((res) => {
        if (!cancelled) setItems(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, 'Không thể tải danh sách chiến dịch đã đăng ký.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [useRealApi, currentUser, volunteerRegistrations, campaigns]);

  const filtered = useMemo(
    () => (statusTab === 'ALL' ? items : items.filter((r) => r.reviewStatus === statusTab)),
    [items, statusTab]
  );

  const handleSelectDetail = async (reg: VolunteerRegistrationDetailDTO) => {
    setSelectedDetail(reg);
    if (!useRealApi) return;
    try {
      const res = await volunteerApi.getRegistrationDetail(reg.registrationId);
      if (res.data) setSelectedDetail(res.data);
    } catch {
      // Giữ dữ liệu hiện có trong modal
    }
  };

  const tabs: { id: StatusTab; label: string; count: number }[] = [
    { id: 'ALL', label: 'Tất cả', count: items.length },
    { id: 'PENDING', label: 'Chờ duyệt', count: items.filter((i) => i.reviewStatus === 'PENDING').length },
    { id: 'APPROVED', label: 'Đã chấp thuận', count: items.filter((i) => i.reviewStatus === 'APPROVED').length },
    { id: 'REJECTED', label: 'Đã từ chối', count: items.filter((i) => i.reviewStatus === 'REJECTED').length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold">
              RegisteredCampaignListForm — UC 2.8
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                useRealApi
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Database className="w-3 h-3" />
              {useRealApi ? 'API thật' : 'Demo UI'}
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Chiến dịch đã đăng ký tình nguyện</h1>
        </div>
        <Link
          to="/volunteer/register"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors"
        >
          <HandHelping className="w-4 h-4" />
          Đăng ký chiến dịch mới
        </Link>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStatusTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              statusTab === t.id
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white text-slate-700 border-slate-200 hover:border-primary-300'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
          Đang tải danh sách đơn đăng ký...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Chưa có đơn đăng ký nào trong mục này.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((reg) => (
            <div
              key={reg.registrationId}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{reg.registrationId}</span>
                  <StatusBadge status={reg.reviewStatus} />
                </div>
                <Link
                  to={`/campaigns/${reg.campaignId}`}
                  className="block font-heading text-base font-bold text-slate-900 hover:text-primary-700"
                >
                  {reg.campaignName}
                </Link>
                <p className="text-xs text-slate-600">
                  <strong>Kỹ năng:</strong> {reg.skills || '—'} • <strong>Lịch rảnh:</strong> {reg.availability || '—'}
                </p>
                {reg.note && <p className="text-xs text-slate-500 italic">"{reg.note}"</p>}
                {reg.rejectionReason && (
                  <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-100 text-xs text-red-700 flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Lý do từ chối:</strong> {reg.rejectionReason}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                <div className="text-xs text-slate-500 md:text-right space-y-0.5">
                  <p>Gửi lúc: {formatDateTime(reg.registeredAt)}</p>
                  {reg.reviewedAt && <p>Duyệt lúc: {formatDateTime(reg.reviewedAt)}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectDetail(reg)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary-200 bg-primary-50/50 hover:bg-primary-100 text-primary-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Xem chi tiết
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal xem chi tiết đơn đăng ký (showDetail — biểu đồ lớp UC 2.8) */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-detail-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-primary-50 border-b border-primary-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-primary-700">Chi tiết đăng ký — UC 2.8</p>
                <h2 id="reg-detail-title" className="font-heading text-base font-bold text-primary-900">
                  {selectedDetail.registrationId}
                </h2>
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
                <StatusBadge status={selectedDetail.reviewStatus} />
              </div>

              <div className="flex flex-wrap gap-4 text-slate-600">
                {selectedDetail.campaignLocation && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-primary-600" />
                    {selectedDetail.campaignLocation}
                  </span>
                )}
                {selectedDetail.campaignStartDate && selectedDetail.campaignEndDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-primary-600" />
                    {formatDate(selectedDetail.campaignStartDate)} – {formatDate(selectedDetail.campaignEndDate)}
                  </span>
                )}
              </div>

              <dl className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Kỹ năng đăng ký</dt>
                  <dd className="font-semibold text-slate-900 text-right">{selectedDetail.skills || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Thời gian rảnh</dt>
                  <dd className="font-semibold text-slate-900 text-right">{selectedDetail.availability || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Thời điểm nộp đơn</dt>
                  <dd className="text-slate-800">{formatDateTime(selectedDetail.registeredAt)}</dd>
                </div>
                {selectedDetail.reviewedBy && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Người xét duyệt</dt>
                    <dd className="font-semibold text-slate-900">{selectedDetail.reviewedBy}</dd>
                  </div>
                )}
                {selectedDetail.reviewedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Thời điểm xét duyệt</dt>
                    <dd className="text-slate-800">{formatDateTime(selectedDetail.reviewedAt)}</dd>
                  </div>
                )}
              </dl>

              {selectedDetail.note && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-700 mb-0.5">Ghi chú của bạn</p>
                  <p className="text-slate-600 italic">{selectedDetail.note}</p>
                </div>
              )}

              {selectedDetail.rejectionReason && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-700">
                  <p className="font-semibold mb-0.5">Lý do từ chối</p>
                  <p>{selectedDetail.rejectionReason}</p>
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
