import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Ban,
  Eye,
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
      setError(extractCampaignApiError(err, 'Không thể tải danh sách chiến dịch.'));
    } finally {
      setLoading(false);
    }
  }, [useRealApi, debouncedKeyword, category, status, demoCampaigns]);

  useEffect(() => {
    void loadCampaigns();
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
          title: 'Đã cập nhật chiến dịch',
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
          title: 'Đã tạo chiến dịch mới',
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
        description: `${closeTarget.campaignId} đã dừng tiếp nhận quyên góp, tình nguyện viên và hồ sơ hỗ trợ.`,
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#202722]">
            Quản lý chiến dịch
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Khởi tạo, điều chỉnh thông tin và đóng các chiến dịch khi hoàn tất mục tiêu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCampaigns()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setEditorTarget(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tạo chiến dịch mới
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#E5E7E2]">
        <div className="p-4">
          <p className="text-xs text-[#606B65]">Tổng hiển thị</p>
          <p className="font-editorial text-2xl font-semibold text-[#202722] mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#606B65]">Đang tiếp nhận</p>
          <p className="font-editorial text-2xl font-semibold text-[#174A3A] mt-1 tabular-nums">{stats.open}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#606B65]">Hoàn thành</p>
          <p className="font-editorial text-2xl font-semibold text-[#1E6F4E] mt-1 tabular-nums">{stats.completed}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#606B65]">Đã đóng</p>
          <p className="font-editorial text-2xl font-semibold text-[#606B65] mt-1 tabular-nums">{stats.closed}</p>
        </div>
      </div>

      {/* Filter Bar */}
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
        subtitle=""
      />

      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B] text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadCampaigns()}
            className="px-3 py-1 rounded-md bg-white border border-[#E8C8C8] text-xs font-medium hover:bg-[#FAF9F6] cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Operations Table */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                <th className="py-3 px-4">Chiến dịch</th>
                <th className="py-3 px-4">Tiến độ quỹ</th>
                <th className="py-3 px-4">Tình nguyện viên</th>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2]">
              {loading && campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#606B65] text-sm">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
                      Đang tải danh sách chiến dịch...
                    </span>
                  </td>
                </tr>
              ) : campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#606B65] text-sm">
                    <div className="flex flex-col items-center gap-2">
                      <SearchX className="w-5 h-5 text-[#606B65]" />
                      <span>Không tìm thấy chiến dịch phù hợp với điều kiện lọc hiện tại.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => {
                  const pct = c.progressPercent ?? calcPercent(c.collectedAmount, c.targetAmount);
                  const isOpen = c.status === 'OPEN';
                  return (
                    <tr key={c.campaignId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-[#202722] line-clamp-1">{c.campaignName}</p>
                        <p className="text-xs text-[#606B65] mt-0.5">
                          {c.campaignId} · {c.category} · {c.location}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="text-xs font-semibold text-[#174A3A]">
                          {formatVND(c.collectedAmount)} ({pct}%)
                        </p>
                        <p className="text-xs text-[#606B65]">
                          Mục tiêu: {formatVND(c.targetAmount)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-[#202722] tabular-nums">
                        {c.approvedVolunteers}/{c.maxVolunteers}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606B65] whitespace-nowrap tabular-nums">
                        <p>{formatDate(c.startDate)}</p>
                        <p>đến {formatDate(c.endDate)}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/campaigns/${c.campaignId}`}
                          title="Xem chi tiết chiến dịch"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Xem
                        </Link>
                        {isOpen ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditorTarget(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] transition-colors cursor-pointer"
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E8C8C8] bg-[#FBF1F1] text-[#A62C2B] hover:bg-[#F5E0E0] text-xs font-medium transition-colors cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Kết thúc
                            </button>
                          </>
                        ) : (
                          <span
                            title="Chiến dịch đã kết thúc chỉ được xem"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#F3F2EC] text-[#606B65] text-xs font-medium"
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

      {/* Confirm Close Campaign Modal */}
      {closeTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-campaign-title"
        >
          <div className="bg-white rounded-xl max-w-md w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#A62C2B]">
                <AlertTriangle className="w-4 h-4" />
                <h2 id="close-campaign-title" className="font-editorial text-lg font-semibold text-[#202722]">
                  Xác nhận kết thúc chiến dịch
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                disabled={closing}
                aria-label="Hủy"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-[#202722]">
              <p>
                Bạn chuẩn bị kết thúc chiến dịch{' '}
                <strong>{closeTarget.campaignName}</strong> ({closeTarget.campaignId}).
              </p>

              <div className="p-3.5 rounded-lg bg-[#FBF5EC] border border-[#E8D5BA] text-xs text-[#9A5B13] leading-relaxed">
                Sau khi kết thúc, toàn bộ kênh tiếp nhận quyên góp, đăng ký tình nguyện viên và hồ sơ hỗ trợ của chiến dịch sẽ đóng lại. Chiến dịch chỉ có thể xem và không thể mở lại.
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#202722]">Chọn trạng thái kết thúc:</p>
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E5E7E2] hover:bg-[#FAF9F6] cursor-pointer">
                  <input
                    type="radio"
                    name="closeStatusChoice"
                    value="CLOSED"
                    checked={closeStatusChoice === 'CLOSED'}
                    onChange={() => setCloseStatusChoice('CLOSED')}
                    className="mt-0.5 accent-[#174A3A]"
                  />
                  <span className="text-xs">
                    <strong className="block text-[#202722]">Đóng chiến dịch</strong>
                    <span className="text-[#606B65]">Dừng triển khai hoặc kết thúc theo thời hạn quản trị.</span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E5E7E2] hover:bg-[#FAF9F6] cursor-pointer">
                  <input
                    type="radio"
                    name="closeStatusChoice"
                    value="COMPLETED"
                    checked={closeStatusChoice === 'COMPLETED'}
                    onChange={() => setCloseStatusChoice('COMPLETED')}
                    className="mt-0.5 accent-[#174A3A]"
                  />
                  <span className="text-xs">
                    <strong className="block text-[#202722]">Hoàn thành mục tiêu</strong>
                    <span className="text-[#606B65]">Đánh dấu chiến dịch đã hoàn tất mục tiêu gây quỹ và giải ngân.</span>
                  </span>
                </label>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseTarget(null)}
                disabled={closing}
                className="px-4 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#F3F2EC] transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmClose()}
                disabled={closing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#A62C2B] hover:bg-[#8C2322] disabled:opacity-60 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {closing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}
                Xác nhận kết thúc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
