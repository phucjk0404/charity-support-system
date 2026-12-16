import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHelping, AlertCircle, Eye, X, MapPin, Calendar, Loader2 } from 'lucide-react';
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
      // Keep current detail
    }
  };

  const tabs: { id: StatusTab; label: string; count: number }[] = [
    { id: 'ALL', label: 'Tất cả', count: items.length },
    { id: 'PENDING', label: 'Chờ duyệt', count: items.filter((i) => i.reviewStatus === 'PENDING').length },
    { id: 'APPROVED', label: 'Đã chấp thuận', count: items.filter((i) => i.reviewStatus === 'APPROVED').length },
    { id: 'REJECTED', label: 'Đã từ chối', count: items.filter((i) => i.reviewStatus === 'REJECTED').length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
            Chiến dịch đã đăng ký
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Theo dõi tình trạng xét duyệt các đơn đăng ký tình nguyện của bạn.
          </p>
        </div>
        <Link
          to="/volunteer/register"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors"
        >
          <HandHelping className="w-4 h-4" />
          Đăng ký chiến dịch mới
        </Link>
      </div>

      <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-lg bg-white border border-[#E5E7E2]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStatusTab(t.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              statusTab === t.id
                ? 'bg-[#174A3A] text-white'
                : 'text-[#606B65] hover:text-[#202722]'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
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

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 flex items-center justify-center gap-2 text-sm text-[#606B65]">
          <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
          Đang tải danh sách đơn đăng ký...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65]">
          Chưa có đơn đăng ký nào trong mục này.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((reg) => (
            <div
              key={reg.registrationId}
              className="bg-white rounded-xl border border-[#E5E7E2] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs text-[#606B65]">{reg.registrationId}</span>
                  <StatusBadge status={reg.reviewStatus} />
                </div>
                <Link
                  to={`/campaigns/${reg.campaignId}`}
                  className="block text-base font-semibold text-[#202722] hover:text-[#174A3A] transition-colors"
                >
                  {reg.campaignName}
                </Link>
                <p className="text-xs text-[#606B65]">
                  <span className="font-medium text-[#202722]">Kỹ năng:</span> {reg.skills || '—'} ·{' '}
                  <span className="font-medium text-[#202722]">Lịch rảnh:</span> {reg.availability || '—'}
                </p>
                {reg.note && <p className="text-xs text-[#606B65]">“{reg.note}”</p>}
                {reg.rejectionReason && (
                  <div className="mt-2 p-2.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Lý do chưa phù hợp:</strong> {reg.rejectionReason}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex md:flex-col items-center md:items-end justify-between gap-2.5 shrink-0">
                <div className="text-xs text-[#606B65] md:text-right space-y-0.5 tabular-nums">
                  <p>Gửi lúc: {formatDateTime(reg.registeredAt)}</p>
                  {reg.reviewedAt && <p>Duyệt lúc: {formatDateTime(reg.reviewedAt)}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void handleSelectDetail(reg)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Xem chi tiết
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-detail-title"
        >
          <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Chi tiết đơn đăng ký</p>
                <h2 id="reg-detail-title" className="font-editorial text-lg font-semibold text-[#202722]">
                  {selectedDetail.registrationId}
                </h2>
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
                <StatusBadge status={selectedDetail.reviewStatus} />
              </div>

              <div className="flex flex-wrap gap-4 text-[#606B65]">
                {selectedDetail.campaignLocation && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#174A3A]" />
                    {selectedDetail.campaignLocation}
                  </span>
                )}
                {selectedDetail.campaignStartDate && selectedDetail.campaignEndDate && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#174A3A]" />
                    {formatDate(selectedDetail.campaignStartDate)} – {formatDate(selectedDetail.campaignEndDate)}
                  </span>
                )}
              </div>

              <dl className="space-y-2.5 pt-3 border-t border-[#E5E7E2]">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Kỹ năng đăng ký</dt>
                  <dd className="font-medium text-[#202722] text-right">{selectedDetail.skills || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Thời gian rảnh</dt>
                  <dd className="font-medium text-[#202722] text-right">{selectedDetail.availability || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Thời điểm nộp đơn</dt>
                  <dd className="text-[#202722] tabular-nums">{formatDateTime(selectedDetail.registeredAt)}</dd>
                </div>
                {selectedDetail.reviewedBy && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#606B65]">Người xét duyệt</dt>
                    <dd className="font-medium text-[#202722]">{selectedDetail.reviewedBy}</dd>
                  </div>
                )}
                {selectedDetail.reviewedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#606B65]">Thời điểm xét duyệt</dt>
                    <dd className="text-[#202722] tabular-nums">{formatDateTime(selectedDetail.reviewedAt)}</dd>
                  </div>
                )}
              </dl>

              {selectedDetail.note && (
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
                  <p className="font-medium text-[#202722] mb-1">Ghi chú của bạn</p>
                  <p className="text-[#606B65] leading-relaxed">{selectedDetail.note}</p>
                </div>
              )}

              {selectedDetail.rejectionReason && (
                <div className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B]">
                  <p className="font-medium mb-1">Lý do từ chối</p>
                  <p>{selectedDetail.rejectionReason}</p>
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
