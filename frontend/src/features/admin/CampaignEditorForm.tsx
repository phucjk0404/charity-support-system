import React, { useState } from 'react';
import { X, Save, AlertCircle, Loader2 } from 'lucide-react';
import { CampaignStatus } from '../../types/domain';
import { CampaignSummaryDTO } from '../../api/campaign.api';
import { toDateInputValue } from '../../api/admin.api';

export interface CampaignEditorFormValues {
  campaignName: string;
  category: string;
  location: string;
  targetBeneficiaryGroup: string;
  description: string;
  targetAmount: number;
  maxVolunteers: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: CampaignStatus;
  acceptingDonations: boolean;
  acceptingVolunteers: boolean;
  acceptingSupportRequests: boolean;
  version?: number;
}

interface CampaignEditorFormProps {
  initial?: CampaignSummaryDTO | null;
  onSubmit: (data: CampaignEditorFormValues) => Promise<void> | void;
  onClose: () => void;
}

const DEFAULT_CATEGORIES = [
  'Giáo dục & Trẻ em',
  'Cứu trợ thiên tai',
  'Y tế & Sức khỏe',
  'Cơ sở hạ tầng',
  'An sinh cộng đồng',
];

type FieldErrors = Partial<Record<keyof CampaignEditorFormValues, string>>;

/** CampaignEditorForm — Presentation Form (UC 2.16: Tạo mới / Chỉnh sửa chiến dịch) */
export const CampaignEditorForm: React.FC<CampaignEditorFormProps> = ({
  initial,
  onSubmit,
  onClose,
}) => {
  const [campaignName, setCampaignName] = useState(initial?.campaignName || '');
  const [category, setCategory] = useState(initial?.category || DEFAULT_CATEGORIES[0]);
  const [location, setLocation] = useState(initial?.location || '');
  const [targetBeneficiaryGroup, setTargetBeneficiaryGroup] = useState(
    initial?.targetBeneficiaryGroup || ''
  );
  const [description, setDescription] = useState(initial?.description || '');
  const [targetAmount, setTargetAmount] = useState<string>(
    String(initial?.targetAmount ?? 100000000)
  );
  const [maxVolunteers, setMaxVolunteers] = useState<string>(String(initial?.maxVolunteers ?? 30));
  const [startDate, setStartDate] = useState(toDateInputValue(initial?.startDate, '2026-12-16'));
  const [endDate, setEndDate] = useState(toDateInputValue(initial?.endDate, '2027-03-31'));
  const [acceptingDonations, setAcceptingDonations] = useState(initial?.acceptingDonations ?? true);
  const [acceptingVolunteers, setAcceptingVolunteers] = useState(
    initial?.acceptingVolunteers ?? true
  );
  const [acceptingSupportRequests, setAcceptingSupportRequests] = useState(
    initial?.acceptingSupportRequests ?? true
  );

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const categories =
    initial?.category && !DEFAULT_CATEGORIES.includes(initial.category)
      ? [initial.category, ...DEFAULT_CATEGORIES]
      : DEFAULT_CATEGORIES;

  const approvedVolunteers = initial?.approvedVolunteers ?? 0;

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!campaignName.trim()) {
      errs.campaignName = 'Vui lòng nhập tên chiến dịch.';
    } else if (campaignName.trim().length > 255) {
      errs.campaignName = 'Tên chiến dịch không vượt quá 255 ký tự.';
    }

    if (!category.trim()) {
      errs.category = 'Vui lòng chọn phân loại chiến dịch.';
    }

    if (!location.trim()) {
      errs.location = 'Vui lòng nhập địa điểm triển khai.';
    }

    if (!targetBeneficiaryGroup.trim()) {
      errs.targetBeneficiaryGroup = 'Vui lòng nhập nhóm đối tượng thụ hưởng.';
    }

    if (!description.trim()) {
      errs.description = 'Vui lòng nhập mô tả chi tiết chiến dịch.';
    }

    const parsedAmount = Number(targetAmount);
    if (!targetAmount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      errs.targetAmount = 'Mục tiêu tài chính phải lớn hơn 0 VND.';
    }

    const parsedMaxVol = Number(maxVolunteers);
    if (
      maxVolunteers.trim() === '' ||
      Number.isNaN(parsedMaxVol) ||
      !Number.isInteger(parsedMaxVol) ||
      parsedMaxVol < 0
    ) {
      errs.maxVolunteers = 'Chỉ tiêu tình nguyện viên phải là số nguyên không âm.';
    } else if (parsedMaxVol < approvedVolunteers) {
      errs.maxVolunteers = `Không được nhỏ hơn số tình nguyện viên đã duyệt (${approvedVolunteers}).`;
    } else if (acceptingVolunteers && parsedMaxVol < 1) {
      errs.maxVolunteers = 'Khi mở tuyển tình nguyện viên, chỉ tiêu tối đa phải từ 1 trở lên.';
    }

    if (!startDate) {
      errs.startDate = 'Vui lòng chọn ngày bắt đầu.';
    }
    if (!endDate) {
      errs.endDate = 'Vui lòng chọn ngày kết thúc.';
    }
    if (startDate && endDate && endDate < startDate) {
      errs.endDate = 'Ngày kết thúc không được sớm hơn ngày bắt đầu.';
    }

    return errs;
  };

  const clearFieldError = (field: keyof CampaignEditorFormValues) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        campaignName: campaignName.trim(),
        category: category.trim(),
        location: location.trim(),
        targetBeneficiaryGroup: targetBeneficiaryGroup.trim(),
        description: description.trim(),
        targetAmount: Number(targetAmount),
        maxVolunteers: Number(maxVolunteers),
        startDate,
        endDate,
        status: initial?.status || 'OPEN',
        acceptingDonations,
        acceptingVolunteers,
        acceptingSupportRequests,
        version: initial?.version,
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể lưu chiến dịch. Vui lòng kiểm tra dữ liệu và thử lại.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-editor-title"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-primary-700">CampaignEditorForm — UC 2.16</p>
            <h2 id="campaign-editor-title" className="font-heading text-base font-bold text-slate-900">
              {initial
                ? `Chỉnh sửa chiến dịch (${initial.campaignId})`
                : 'Tạo chiến dịch từ thiện mới'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng biểu mẫu"
            className="p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} noValidate className="p-6 space-y-4">
          {submitError && (
            <div className="flex items-start gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="ce-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Tên chiến dịch *
              </label>
              <input
                id="ce-name"
                type="text"
                value={campaignName}
                onChange={(e) => {
                  setCampaignName(e.target.value);
                  clearFieldError('campaignName');
                }}
                placeholder="VD: Xuân Yêu Thương — Trao Quà Tết Cho Hộ Nghèo 2027"
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.campaignName
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.campaignName && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.campaignName}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Phân loại *
              </label>
              <select
                id="ce-cat"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  clearFieldError('category');
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Địa điểm triển khai *
              </label>
              <input
                id="ce-loc"
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  clearFieldError('location');
                }}
                placeholder="VD: Hà Giang & Cao Bằng"
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.location
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.location && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.location}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-target" className="block text-xs font-semibold text-slate-700 mb-1">
                Mục tiêu tài chính (VND) *
              </label>
              <input
                id="ce-target"
                type="number"
                min={1000}
                step={1000000}
                value={targetAmount}
                onChange={(e) => {
                  setTargetAmount(e.target.value);
                  clearFieldError('targetAmount');
                }}
                className={`w-full px-3 py-2 rounded-lg border text-sm tabular-nums focus:outline-none focus:ring-2 ${
                  fieldErrors.targetAmount
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.targetAmount && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.targetAmount}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-maxv" className="block text-xs font-semibold text-slate-700 mb-1">
                Chỉ tiêu tình nguyện viên *
                {initial ? (
                  <span className="font-normal text-slate-500 ml-1 tabular-nums">
                    (đã duyệt: {approvedVolunteers})
                  </span>
                ) : null}
              </label>
              <input
                id="ce-maxv"
                type="number"
                min={approvedVolunteers}
                value={maxVolunteers}
                onChange={(e) => {
                  setMaxVolunteers(e.target.value);
                  clearFieldError('maxVolunteers');
                }}
                className={`w-full px-3 py-2 rounded-lg border text-sm tabular-nums focus:outline-none focus:ring-2 ${
                  fieldErrors.maxVolunteers
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.maxVolunteers && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.maxVolunteers}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-start" className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày bắt đầu *
              </label>
              <input
                id="ce-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  clearFieldError('startDate');
                  clearFieldError('endDate');
                }}
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.startDate
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.startDate && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.startDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="ce-end" className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày kết thúc *
              </label>
              <input
                id="ce-end"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  clearFieldError('endDate');
                }}
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.endDate
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.endDate && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.endDate}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ce-group" className="block text-xs font-semibold text-slate-700 mb-1">
                Nhóm đối tượng thụ hưởng *
              </label>
              <input
                id="ce-group"
                type="text"
                value={targetBeneficiaryGroup}
                onChange={(e) => {
                  setTargetBeneficiaryGroup(e.target.value);
                  clearFieldError('targetBeneficiaryGroup');
                }}
                placeholder="VD: Hộ nghèo và trẻ em mồ côi vùng cao"
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.targetBeneficiaryGroup
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.targetBeneficiaryGroup && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.targetBeneficiaryGroup}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ce-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Mô tả chi tiết chiến dịch *
              </label>
              <textarea
                id="ce-desc"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  clearFieldError('description');
                }}
                placeholder="Mô tả mục tiêu, phạm vi hoạt động và kế hoạch phân bổ quỹ..."
                className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.description
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {fieldErrors.description && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.description}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-2 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptingDonations}
                onChange={(e) => setAcceptingDonations(e.target.checked)}
                className="rounded text-primary-600"
              />
              Mở nhận quyên góp
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptingVolunteers}
                onChange={(e) => {
                  setAcceptingVolunteers(e.target.checked);
                  clearFieldError('maxVolunteers');
                }}
                className="rounded text-primary-600"
              />
              Mở tuyển tình nguyện viên
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptingSupportRequests}
                onChange={(e) => setAcceptingSupportRequests(e.target.checked)}
                className="rounded text-primary-600"
              />
              Mở tiếp nhận hồ sơ hỗ trợ
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-4 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              {initial ? `Phiên bản hiện tại: version = ${initial.version}` : 'Trạng thái khởi tạo: OPEN'}
            </span>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {initial ? 'Lưu cập nhật' : 'Tạo chiến dịch'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
