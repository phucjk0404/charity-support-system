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
  Database,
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

/** VolunteerReviewForm — Presentation Form (UC 2.15 Duyệt đăng ký TNV + UC 2.19 Thông báo kết quả xét duyệt) */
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
    loadData();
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
        description: 'NotificationWorkerProcess đã đẩy email thông báo bất đồng bộ (UC 2.19).',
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
        description: 'Lý do từ chối đã được đẩy sang hàng đợi thông báo (UC 2.19).',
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold">
              VolunteerReviewForm — UC 2.15 + UC 2.19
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
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Xét duyệt tình nguyện viên &amp; Nhật ký thông báo
          </h1>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Main Tabs: UC 2.15 vs UC 2.19 */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('REVIEWS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'REVIEWS'
              ? 'bg-primary-600 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Danh sách xét duyệt (UC 2.15)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('NOTIFICATIONS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'NOTIFICATIONS'
              ? 'bg-primary-600 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Bell className="w-4 h-4" />
          Nhật ký gửi thông báo (UC 2.19)
          {pendingNotiCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
              {pendingNotiCount} lỗi
            </span>
          )}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: Xét duyệt đơn đăng ký (UC 2.15) */}
      {activeTab === 'REVIEWS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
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
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-primary-50 text-primary-800 border-primary-300'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
              Đang tải danh sách xét duyệt...
            </div>
          ) : registrations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Không có đơn đăng ký nào ở trạng thái này.
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map((reg) => {
                const busy = actionId === reg.registrationId;
                return (
                  <div
                    key={reg.registrationId}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">{reg.registrationId}</span>
                          <StatusBadge status={reg.reviewStatus} />
                          <span className="text-[11px] text-slate-400 font-mono">@Version={reg.version}</span>
                        </div>
                        <h2 className="font-heading text-base font-bold text-slate-900 mt-1">
                          {reg.volunteerName}{' '}
                          <span className="text-xs font-normal text-slate-500">({reg.volunteerEmail})</span>
                        </h2>
                        <p className="text-xs font-semibold text-primary-800 mt-0.5">
                          Chiến dịch: {reg.campaignName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">Gửi lúc: {formatDateTime(reg.registeredAt)}</span>
                        <button
                          type="button"
                          onClick={() => setDetailModal(reg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Hồ sơ
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                      <p>
                        <strong>Kỹ năng:</strong> {reg.skills || '—'}
                      </p>
                      <p>
                        <strong>Lịch rảnh:</strong> {reg.availability || '—'}
                      </p>
                      {reg.note && (
                        <p className="sm:col-span-2 text-slate-600 italic">
                          <strong>Ghi chú:</strong> {reg.note}
                        </p>
                      )}
                    </div>

                    {reg.reviewStatus === 'PENDING' ? (
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        {rejectingId === reg.registrationId ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Bắt buộc nhập lý do từ chối đơn đăng ký..."
                              className="flex-1 px-3 py-2 rounded-lg border border-red-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-200"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRejectConfirm(reg.registrationId)}
                              className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                            >
                              {busy ? 'Đang xử lý...' : 'Xác nhận từ chối'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(null);
                                setReason('');
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                              <Mail className="w-3.5 h-3.5 text-primary-600" />
                              Tự động đẩy thông báo bất đồng bộ qua NotificationQueue sau khi duyệt
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setRejectingId(reg.registrationId)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                Từ chối
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApprove(reg.registrationId)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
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
                      <p className="text-xs text-slate-500 pt-1">
                        Đã xử lý bởi <strong>{reg.reviewedBy || 'Quản trị viên'}</strong> lúc{' '}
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

      {/* TAB 2: Nhật ký gửi thông báo bất đồng bộ & Retry (UC 2.19) */}
      {activeTab === 'NOTIFICATIONS' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <th className="py-3.5 px-4">Mã TB</th>
                  <th className="py-3.5 px-4">Người nhận</th>
                  <th className="py-3.5 px-4">Tiêu đề &amp; Nội dung</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4">Thời gian</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notiList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      Chưa có thông báo nào được ghi nhận.
                    </td>
                  </tr>
                ) : (
                  notiList.map((n) => (
                    <tr key={n.notificationId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{n.notificationId}</td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                        {n.recipientAccountId}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                        <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{n.content}</p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={n.deliveryStatus} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        <p>Tạo: {formatDateTime(n.createdAt)}</p>
                        {n.sentAt && <p>Gửi: {formatDateTime(n.sentAt)}</p>}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {n.deliveryStatus !== 'SENT' && (
                          <button
                            type="button"
                            disabled={actionId === n.notificationId}
                            onClick={() => handleRetryNoti(n.notificationId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold cursor-pointer"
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

      {/* Modal xem chi tiết hồ sơ TNV (displayDetail — biểu đồ lớp UC 2.15) */}
      {detailModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-primary-50 border-b border-primary-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-primary-700">Chi tiết hồ sơ xét duyệt — UC 2.15</p>
                <h2 className="font-heading text-base font-bold text-primary-900">{detailModal.registrationId}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-heading text-sm font-bold text-slate-900">{detailModal.volunteerName}</p>
                <StatusBadge status={detailModal.reviewStatus} />
              </div>
              <dl className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-semibold text-slate-900">{detailModal.volunteerEmail}</dd>
                </div>
                {detailModal.volunteerPhone && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Số điện thoại</dt>
                    <dd className="font-semibold text-slate-900">{detailModal.volunteerPhone}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Chiến dịch</dt>
                  <dd className="font-semibold text-primary-800 text-right">{detailModal.campaignName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Kỹ năng</dt>
                  <dd className="text-slate-800 text-right">{detailModal.skills || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Lịch rảnh</dt>
                  <dd className="text-slate-800 text-right">{detailModal.availability || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Phiên bản (@Version)</dt>
                  <dd className="font-mono text-slate-700">{detailModal.version}</dd>
                </div>
              </dl>
              {detailModal.note && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-700 mb-0.5">Ghi chú</p>
                  <p className="text-slate-600 italic">{detailModal.note}</p>
                </div>
              )}
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModal(null)}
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
