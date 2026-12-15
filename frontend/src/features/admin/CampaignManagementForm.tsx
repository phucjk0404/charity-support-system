import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Ban,
  Eye,
  Database,
  RefreshCw,
  AlertCircle,
  Lock,
  Loader2,
  AlertTriangle,
  X,
  SearchX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../context/AppStoreContext';
import {
  adminApi,
  toEndOfDayIso,
  toStartOfDayIso,
} from '../../api/admin.api';
import {
  CampaignSummaryDTO,
  extractCampaignApiError,
} from '../../api/campaign.api';
import { hasRealBackendJwt } from '../../api/volunteer.api';
import { useDebounce } from '../../hooks/useDebounce';
import { calcPercent, formatDate, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { CampaignSearchForm } from '../campaigns/CampaignSearchForm';
import { CampaignEditorForm, CampaignEditorFormValues } from './CampaignEditorForm';

/** CampaignManagementForm — Presentation Form (UC 2.16: Quản lý chiến dịch) */
export const CampaignManagementForm: React.FC = () => {
  const {
    campaigns: demoCampaigns,
    createCampaign: createDemoCampaign,
    updateCampaign: updateDemoCampaign,
    closeCampaign: closeDemoCampaign,
    pushToast,
  } = useAppStore();

  const useRealApi = hasRealBackendJwt();

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const debouncedKeyword = useDebounce(keyword, 300);

  const [campaigns, setCampaigns] = useState<CampaignSummaryDTO[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editorTarget, setEditorTarget] = useState<CampaignSummaryDTO | null | undefined>(undefined);
  const [closeTarget, setCloseTarget] = useState<CampaignSummaryDTO | null>(null);
  const [closeStatusChoice, setCloseStatusChoice] = useState<'CLOSED' | 'COMPLETED'>('CLOSED');
  const [closing, setClosing] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setError('');
    if (!useRealApi) {
      const q = debouncedKeyword.trim().toLowerCase();
      const filtered: CampaignSummaryDTO[] = demoCampaigns
        .filter((c) => {
          if (category !== 'ALL' && c.category !== category) return false;
          if (status !== 'ALL' && c.status !== status) return false;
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
      setCampaigns(filtered);
      setAllCategories(Array.from(new Set(demoCampaigns.map((c) => c.category))).sort());
      return;
    }

    setLoading(true);
    try {
      const res = await adminApi.listCampaigns({
        keyword: debouncedKeyword,
        category,
        status,
      });
      const list = res.data || [];
      setCampaigns(list);
      setAllCategories((prev) => {
        const merged = new Set([...prev, ...list.map((c) => c.category)]);
        return Array.from(merged).sort();
      });
    } catch (err) {
      setError(extractCampaignApiError(err, 'Không thể tải danh sách chiến dịch quản trị.'));
    } finally {
      setLoading(false);
    }
  }, [useRealApi, debouncedKeyword, category, status, demoCampaigns]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const stats = useMemo(() => {
    return {
      total: campaigns.length,
      open: campaigns.filter((c) => c.status === 'OPEN').length,
      completed: campaigns.filter((c) => c.status === 'COMPLETED').length,
      closed: campaigns.filter((c) => c.status === 'CLOSED').length,
    };
  }, [campaigns]);

  const handleSaveCampaign = async (data: CampaignEditorFormValues) => {
    if (!useRealApi) {
      if (editorTarget) {
        if (editorTarget.status !== 'OPEN') {
          throw new Error('Chiến dịch đã kết thúc, chỉ được xem và không thể cập nhật.');
        }
        updateDemoCampaign(editorTarget.campaignId, {
          campaignName: data.campaignName,
          category: data.category,
          location: data.location,
          targetBeneficiaryGroup: data.targetBeneficiaryGroup,
          description: data.description,
          targetAmount: data.targetAmount,
          maxVolunteers: data.maxVolunteers,
          startDate: data.startDate,
          endDate: data.endDate,
          acceptingDonations: data.acceptingDonations,
          acceptingVolunteers: data.acceptingVolunteers,
          acceptingSupportRequests: data.acceptingSupportRequests,
        });
      } else {
        createDemoCampaign({
          campaignName: data.campaignName,
          category: data.category,
          location: data.location,
          targetBeneficiaryGroup: data.targetBeneficiaryGroup,
          description: data.description,
          targetAmount: data.targetAmount,
          maxVolunteers: data.maxVolunteers,
          startDate: data.startDate,
          endDate: data.endDate,
          status: 'OPEN',
          acceptingDonations: data.acceptingDonations,
          acceptingVolunteers: data.acceptingVolunteers,
          acceptingSupportRequests: data.acceptingSupportRequests,
        });
      }
      return;
    }

    try {
      if (editorTarget) {
        await adminApi.updateCampaign(editorTarget.campaignId, {
          campaignName: data.campaignName,
          category: data.category,
          location: data.location,
          targetBeneficiaryGroup: data.targetBeneficiaryGroup,
          description: data.description,
          targetAmount: data.targetAmount,
          maxVolunteers: data.maxVolunteers,
          startDate: toStartOfDayIso(data.startDate),
          endDate: toEndOfDayIso(data.endDate),
          acceptingDonations: data.acceptingDonations,
          acceptingVolunteers: data.acceptingVolunteers,
          acceptingSupportRequests: data.acceptingSupportRequests,
          version: editorTarget.version,
        });
        pushToast({
          type: 'success',
          title: 'Cập nhật chiến dịch thành công',
          description: `${editorTarget.campaignId} — ${data.campaignName}`,
        });
      } else {
        const res = await adminApi.createCampaign({
          campaignName: data.campaignName,
          category: data.category,
          location: data.location,
          targetBeneficiaryGroup: data.targetBeneficiaryGroup,
          description: data.description,
          targetAmount: data.targetAmount,
          maxVolunteers: data.maxVolunteers,
          startDate: toStartOfDayIso(data.startDate),
          endDate: toEndOfDayIso(data.endDate),
          acceptingDonations: data.acceptingDonations,
          acceptingVolunteers: data.acceptingVolunteers,
          acceptingSupportRequests: data.acceptingSupportRequests,
        });
        pushToast({
          type: 'success',
          title: 'Tạo chiến dịch mới thành công',
          description: res.data?.campaignId
            ? `${res.data.campaignId} — ${data.campaignName}`
            : data.campaignName,
        });
      }
      await loadCampaigns();
    } catch (err) {
      throw new Error(extractCampaignApiError(err, 'Không thể lưu thông tin chiến dịch.'));
    }
  };

  const handleConfirmClose = async () => {
    if (!closeTarget) return;
    setError('');

    if (!useRealApi) {
      if (closeStatusChoice === 'COMPLETED') {
        updateDemoCampaign(closeTarget.campaignId, {
          status: 'COMPLETED',
          acceptingDonations: false,
          acceptingVolunteers: false,
          acceptingSupportRequests: false,
        });
      } else {
        closeDemoCampaign(closeTarget.campaignId);
      }
      setCloseTarget(null);
      return;
    }

    setClosing(true);
    try {
      await adminApi.closeCampaign(closeTarget.campaignId, { status: closeStatusChoice });
      pushToast({
        type: 'info',
        title:
          closeStatusChoice === 'COMPLETED'
            ? 'Đã đánh dấu hoàn thành chiến dịch'
            : 'Đã đóng chiến dịch',
        description: `${closeTarget.campaignId} đã dừng tiếp nhận quyên góp, TNV và hồ sơ hỗ trợ.`,
      });
      setCloseTarget(null);
      await loadCampaigns();
    } catch (err) {
      setError(extractCampaignApiError(err, 'Không thể kết thúc chiến dịch.'));
      setCloseTarget(null);
    } finally {
      setClosing(false);
    }
  };

  const handleResetFilters = () => {
    setKeyword('');
    setCategory('ALL');
    setStatus('ALL');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold">
              CampaignManagementForm — UC 2.16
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
            Quản lý chiến dịch từ thiện
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tạo mới, cập nhật hoặc kết thúc chiến dịch. Chiến dịch đã kết thúc chỉ được xem và không thể mở lại.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadCampaigns}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setEditorTarget(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tạo chiến dịch mới
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Hiển thị</p>
          <p className="font-heading text-2xl font-bold text-primary-900 mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Đang tiếp nhận</p>
          <p className="font-heading text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {stats.open}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Hoàn thành</p>
          <p className="font-heading text-2xl font-bold text-cyan-800 mt-1 tabular-nums">
            {stats.completed}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Đã đóng</p>
          <p className="font-heading text-2xl font-bold text-slate-600 mt-1 tabular-nums">
            {stats.closed}
          </p>
        </div>
      </div>

      {/* Search & Filter (UC 2.16 Main Flow) */}
      <CampaignSearchForm
        keyword={keyword}
        category={category}
        status={status}
        categories={allCategories}
        loading={loading}
        onKeywordChange={setKeyword}
        onCategoryChange={setCategory}
        onStatusChange={setStatus}
        onReset={handleResetFilters}
        subtitle="Tìm kiếm & lọc chiến dịch quản trị (UC 2.16)"
      />

      {error && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadCampaigns}
            className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Campaign Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4">Tiến độ quỹ</th>
                <th className="py-3.5 px-4">TNV</th>
                <th className="py-3.5 px-4">Thời gian</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-600" />
                      Đang tải danh sách chiến dịch...
                    </span>
                  </td>
                </tr>
              ) : campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    <div className="flex flex-col items-center gap-2">
                      <SearchX className="w-6 h-6 text-slate-400" />
                      <span>Không tìm thấy chiến dịch phù hợp với điều kiện lọc hiện tại.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => {
                  const pct = c.progressPercent ?? calcPercent(c.collectedAmount, c.targetAmount);
                  const isOpen = c.status === 'OPEN';
                  return (
                    <tr key={c.campaignId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-slate-900 line-clamp-1">{c.campaignName}</p>
                        <p className="text-xs text-slate-500">
                          {c.campaignId} • {c.category} • {c.location}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="text-xs font-bold text-primary-900">
                          {formatVND(c.collectedAmount)} ({pct}%)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Mục tiêu: {formatVND(c.targetAmount)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 tabular-nums">
                        {c.approvedVolunteers}/{c.maxVolunteers}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        <p>{formatDate(c.startDate)}</p>
                        <p className="text-[11px] text-slate-500">đến {formatDate(c.endDate)}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/campaigns/${c.campaignId}`}
                          title="Xem chi tiết chiến dịch"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem
                        </Link>
                        {isOpen ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditorTarget(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCloseTarget(c);
                                setCloseStatusChoice('CLOSED');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Kết thúc
                            </button>
                          </>
                        ) : (
                          <span
                            title="Chiến dịch đã kết thúc chỉ được xem, không được cập nhật hoặc mở lại"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Chỉ xem
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {editorTarget !== undefined && (
        <CampaignEditorForm
          initial={editorTarget}
          onSubmit={handleSaveCampaign}
          onClose={() => setEditorTarget(undefined)}
        />
      )}

      {/* Confirm Close Campaign Modal (UC 2.16 Alt 3.16.2.2.6 & 3.16.2.2.7) */}
      {closeTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-campaign-title"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-red-50/70 border-b border-red-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-5 h-5" />
                <h2 id="close-campaign-title" className="font-heading text-base font-bold">
                  Xác nhận kết thúc chiến dịch
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                disabled={closing}
                aria-label="Hủy"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p>
                Bạn chuẩn bị kết thúc chiến dịch{' '}
                <strong className="text-slate-900">{closeTarget.campaignName}</strong> (
                <code>{closeTarget.campaignId}</code>).
              </p>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                Sau khi kết thúc, hệ thống sẽ <strong>tắt toàn bộ kênh tiếp nhận</strong> (quyên góp,
                đăng ký tình nguyện viên, hồ sơ hỗ trợ). Chiến dịch đã kết thúc <strong>chỉ được xem</strong>{' '}
                và không thể cập nhật hay mở lại.
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Chọn trạng thái kết thúc:</p>
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="closeStatusChoice"
                    value="CLOSED"
                    checked={closeStatusChoice === 'CLOSED'}
                    onChange={() => setCloseStatusChoice('CLOSED')}
                    className="mt-0.5 text-primary-600"
                  />
                  <span className="text-xs">
                    <strong className="block text-slate-900">Đóng chiến dịch (CLOSED)</strong>
                    Dừng triển khai hoặc kết thúc theo thời hạn quản trị.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="closeStatusChoice"
                    value="COMPLETED"
                    checked={closeStatusChoice === 'COMPLETED'}
                    onChange={() => setCloseStatusChoice('COMPLETED')}
                    className="mt-0.5 text-primary-600"
                  />
                  <span className="text-xs">
                    <strong className="block text-slate-900">Hoàn thành mục tiêu (COMPLETED)</strong>
                    Đánh dấu chiến dịch đã hoàn tất mục tiêu gây quỹ &amp; giải ngân.
                  </span>
                </label>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                disabled={closing}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Hủy thao tác
              </button>
              <button
                type="button"
                onClick={handleConfirmClose}
                disabled={closing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {closing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Ban className="w-3.5 h-3.5" />
                )}
                Xác nhận kết thúc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
