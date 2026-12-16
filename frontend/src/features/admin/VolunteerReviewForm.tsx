import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Mail,
  Eye,
  X,
  RefreshCw,
  AlertCircle,
  Loader2,
  Bell,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  volunteerApi,
  VolunteerRegistrationDetailDTO,
} from '../../api/volunteer.api';
import { NotificationItem } from '../../types/domain';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';

type ReviewTab = 'REVIEWS' | 'NOTIFICATIONS';
type StatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

export const VolunteerReviewForm: React.FC = () => {
  const {
    volunteerRegistrations,
    campaigns,
    notifications,
    reviewVolunteerRegistration,
    retryNotification,
    pushToast,
  } = useAppStore();

  const useRealApi = hasRealBackendJwt();
  const [activeTab, setActiveTab] = useState<ReviewTab>('REVIEWS');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING');

  const [registrations, setRegistrations] = useState<VolunteerRegistrationDetailDTO[]>([]);
  const [notiList, setNotiList] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [detailModal, setDetailModal] = useState<VolunteerRegistrationDetailDTO | null>(null);

  const loadData = useCallback(async () => {
    setError('');
    if (!useRealApi) {
      const mapped: VolunteerRegistrationDetailDTO[] = volunteerRegistrations
        .filter((r) => statusFilter === 'ALL' || r.reviewStatus === statusFilter)
        .map((r) => {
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
            volunteerPhone: '',
            skills: r.skills,
            availability: r.availability,
            note: r.note || null,
            registeredAt: r.registeredAt,
            reviewStatus: r.reviewStatus,
            reviewedAt: r.reviewedAt || null,
            reviewedBy: r.reviewedBy || null,
            rejectionReason: r.rejectionReason || null,
            version: r.version,
          };
        });
      setRegistrations(mapped);
      setNotiList(notifications);
      return;
    }

    setLoading(true);
    try {
      const [regRes, notiRes] = await Promise.all([
        volunteerApi.listRegistrationsForAdmin(statusFilter),
        volunteerApi.allNotificationsForAdmin(),
      ]);
      setRegistrations(regRes.data || []);
      setNotiList(notiRes.data || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tải danh sách xét duyệt tình nguyện viên.'));
    } finally {
      setLoading(false);
    }
  }, [useRealApi, statusFilter, volunteerRegistrations, campaigns, notifications]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApprove = async (registrationId: string) => {
    setError('');
    if (!useRealApi) {
      reviewVolunteerRegistration(registrationId, true);
      return;
    }
    setActionId(registrationId);
    try {
      await volunteerApi.approveRegistration(registrationId);
      pushToast({
        type: 'success',
        title: 'Đã chấp thuận đơn tình nguyện viên',
        description: 'Email thông báo kết quả đã được xếp lịch gửi tới tình nguyện viên.',
      });
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể chấp thuận đơn đăng ký.'));
    } finally {
      setActionId(null);
    }
  };

  const handleRejectConfirm = async (registrationId: string) => {
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do từ chối trước khi xác nhận.');
      return;
    }
    setError('');
    if (!useRealApi) {
      reviewVolunteerRegistration(registrationId, false, reason.trim());
      setRejectingId(null);
      setReason('');
      return;
    }
    setActionId(registrationId);
    try {
      await volunteerApi.rejectRegistration(registrationId, reason.trim());
      pushToast({
        type: 'info',
        title: 'Đã từ chối đơn tình nguyện viên',
        description: 'Thông báo kèm lý do đã được gửi tới người đăng ký.',
      });
      setRejectingId(null);
      setReason('');
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể từ chối đơn đăng ký.'));
    } finally {
      setActionId(null);
    }
  };

  const handleRetryNoti = async (notificationId: string) => {
    if (!useRealApi) {
      retryNotification(notificationId);
      return;
    }
    setActionId(notificationId);
    try {
      await volunteerApi.retryNotification(notificationId);
      pushToast({ type: 'success', title: 'Đã kích hoạt gửi lại thông báo' });
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể gửi lại thông báo.'));
    } finally {
      setActionId(null);
    }
  };

  const pendingNotiCount = notiList.filter((n) => n.deliveryStatus === 'PENDING_RETRY').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#202722]">
            Xét duyệt tình nguyện viên
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Thẩm định hồ sơ đăng ký tham gia chiến dịch và theo dõi trạng thái gửi email thông báo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Primary Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E7E2] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('REVIEWS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'REVIEWS'
              ? 'bg-[#174A3A] text-white'
              : 'bg-white border border-[#E5E7E2] text-[#202722] hover:bg-[#FAF9F6]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Danh sách xét duyệt
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('NOTIFICATIONS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'NOTIFICATIONS'
              ? 'bg-[#174A3A] text-white'
              : 'bg-white border border-[#E5E7E2] text-[#202722] hover:bg-[#FAF9F6]'
          }`}
        >
          <Bell className="w-4 h-4" />
          Nhật ký gửi thông báo
          {pendingNotiCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#FBF5EC] text-[#9A5B13] border border-[#E8D5BA] text-[10px] font-semibold tabular-nums">
              {pendingNotiCount} chờ gửi lại
            </span>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: Volunteer Reviews */}
      {activeTab === 'REVIEWS' && (
        <div className="space-y-4">
          <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-lg bg-white border border-[#E5E7E2]">
            {(
              [
                { id: 'PENDING', label: 'Chờ duyệt' },
                { id: 'APPROVED', label: 'Đã chấp thuận' },
                { id: 'REJECTED', label: 'Đã từ chối' },
                { id: 'ALL', label: 'Tất cả' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[#174A3A] text-white'
                    : 'text-[#606B65] hover:text-[#202722]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 flex items-center justify-center gap-2 text-sm text-[#606B65]">
              <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
              Đang tải danh sách xét duyệt...
            </div>
          ) : registrations.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 text-center text-sm text-[#606B65]">
              Không có đơn đăng ký nào ở trạng thái này.
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map((reg) => {
                const busy = actionId === reg.registrationId;
                return (
                  <div
                    key={reg.registrationId}
                    className="bg-white rounded-xl border border-[#E5E7E2] p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-[#606B65]">{reg.registrationId}</span>
                          <StatusBadge status={reg.reviewStatus} />
                        </div>
                        <h2 className="text-base font-semibold text-[#202722] mt-1">
                          {reg.volunteerName}{' '}
                          <span className="text-xs font-normal text-[#606B65]">({reg.volunteerEmail})</span>
                        </h2>
                        <p className="text-xs font-medium text-[#174A3A] mt-0.5">
                          Chiến dịch: {reg.campaignName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs text-[#606B65] tabular-nums">
                          Gửi lúc: {formatDateTime(reg.registeredAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailModal(reg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Hồ sơ
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#FAF9F6] border border-[#E5E7E2] p-3.5 rounded-lg text-[#202722]">
                      <p>
                        <span className="text-[#606B65]">Kỹ năng:</span> {reg.skills || '—'}
                      </p>
                      <p>
                        <span className="text-[#606B65]">Lịch rảnh:</span> {reg.availability || '—'}
                      </p>
                      {reg.note && (
                        <p className="sm:col-span-2 text-[#606B65]">
                          <span className="font-medium text-[#202722]">Ghi chú:</span> {reg.note}
                        </p>
                      )}
                    </div>

                    {reg.reviewStatus === 'PENDING' ? (
                      <div className="pt-2 border-t border-[#E5E7E2] space-y-3">
                        {rejectingId === reg.registrationId ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Nhập lý do từ chối đơn đăng ký..."
                              className="flex-1 px-3 py-2 rounded-lg border border-[#E8C8C8] text-xs text-[#202722] focus:outline-none focus:border-[#A62C2B]"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRejectConfirm(reg.registrationId)}
                              className="px-3.5 py-2 rounded-lg bg-[#A62C2B] hover:bg-[#8C2322] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                            >
                              {busy ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(null);
                                setReason('');
                              }}
                              className="px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#FAF9F6] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-[#606B65] inline-flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-[#174A3A]" />
                              Tự động gửi email thông báo kết quả cho tình nguyện viên sau khi duyệt
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setRejectingId(reg.registrationId)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8C8C8] bg-[#FBF1F1] text-[#A62C2B] hover:bg-[#F5E0E0] text-xs font-medium cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                Từ chối
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApprove(reg.registrationId)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                              >
                                {busy ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                Chấp thuận
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#606B65] pt-1 tabular-nums">
                        Đã xử lý bởi <strong className="text-[#202722]">{reg.reviewedBy || 'Quản trị viên'}</strong> lúc{' '}
                        {formatDateTime(reg.reviewedAt || '')}
                        {reg.rejectionReason ? ` — Lý do: ${reg.rejectionReason}` : ''}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Notification Delivery Log */}
      {activeTab === 'NOTIFICATIONS' && (
        <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                  <th className="py-3 px-4">Mã thông báo</th>
                  <th className="py-3 px-4">Người nhận</th>
                  <th className="py-3 px-4">Tiêu đề &amp; Nội dung</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E2]">
                {notiList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-[#606B65]">
                      Chưa có thông báo nào được ghi nhận.
                    </td>
                  </tr>
                ) : (
                  notiList.map((n) => (
                    <tr key={n.notificationId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-[#606B65]">{n.notificationId}</td>
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#202722]">
                        {n.recipientAccountId}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-xs font-medium text-[#202722]">{n.title}</p>
                        <p className="text-xs text-[#606B65] line-clamp-2 mt-0.5">{n.content}</p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={n.deliveryStatus} context="notification" />
                      </td>
                      <td className="py-3 px-4 text-xs text-[#606B65] whitespace-nowrap tabular-nums">
                        <p>Tạo: {formatDateTime(n.createdAt)}</p>
                        {n.sentAt && <p>Gửi: {formatDateTime(n.sentAt)}</p>}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {n.deliveryStatus !== 'SENT' && (
                          <button
                            type="button"
                            disabled={actionId === n.notificationId}
                            onClick={() => void handleRetryNoti(n.notificationId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E8D5BA] bg-[#FBF5EC] text-[#9A5B13] hover:bg-[#F5E9D6] text-xs font-medium cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Gửi lại
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailModal && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Chi tiết hồ sơ tình nguyện viên</p>
                <h2 className="font-editorial text-lg font-semibold text-[#202722]">
                  {detailModal.registrationId}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#202722]">{detailModal.volunteerName}</p>
                <StatusBadge status={detailModal.reviewStatus} />
              </div>
              <dl className="space-y-2.5 pt-2 border-t border-[#E5E7E2]">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Email</dt>
                  <dd className="font-medium text-[#202722]">{detailModal.volunteerEmail}</dd>
                </div>
                {detailModal.volunteerPhone && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#606B65]">Số điện thoại</dt>
                    <dd className="font-medium text-[#202722] tabular-nums">{detailModal.volunteerPhone}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Chiến dịch</dt>
                  <dd className="font-medium text-[#174A3A] text-right">{detailModal.campaignName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Kỹ năng</dt>
                  <dd className="text-[#202722] text-right">{detailModal.skills || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#606B65]">Lịch rảnh</dt>
                  <dd className="text-[#202722] text-right">{detailModal.availability || '—'}</dd>
                </div>
              </dl>
              {detailModal.note && (
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
                  <p className="font-medium text-[#202722] mb-1">Ghi chú</p>
                  <p className="text-[#606B65] leading-relaxed">{detailModal.note}</p>
                </div>
              )}
            </div>
            <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModal(null)}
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
