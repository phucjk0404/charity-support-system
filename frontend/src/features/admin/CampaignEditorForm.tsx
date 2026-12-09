import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { Campaign } from '../../types/domain';

interface CampaignEditorFormProps {
  initial?: Campaign | null;
  onSubmit: (
    data: Omit<Campaign, 'campaignId' | 'collectedAmount' | 'approvedVolunteers' | 'version' | 'coverGradient'>
  ) => void;
  onClose: () => void;
}

/** CampaignEditorForm — Presentation Form (UC 2.16: Tạo mới / Chỉnh sửa chiến dịch) */
export const CampaignEditorForm: React.FC<CampaignEditorFormProps> = ({ initial, onSubmit, onClose }) => {
  const [campaignName, setCampaignName] = useState(initial?.campaignName || '');
  const [category, setCategory] = useState(initial?.category || 'Giáo dục & Trẻ em');
  const [location, setLocation] = useState(initial?.location || '');
  const [targetBeneficiaryGroup, setTargetBeneficiaryGroup] = useState(
    initial?.targetBeneficiaryGroup || ''
  );
  const [description, setDescription] = useState(initial?.description || '');
  const [targetAmount, setTargetAmount] = useState(initial?.targetAmount || 100000000);
  const [maxVolunteers, setMaxVolunteers] = useState(initial?.maxVolunteers || 30);
  const [startDate, setStartDate] = useState(initial?.startDate || '2026-12-10');
  const [endDate, setEndDate] = useState(initial?.endDate || '2027-03-31');
  const [acceptingDonations, setAcceptingDonations] = useState(initial?.acceptingDonations ?? true);
  const [acceptingVolunteers, setAcceptingVolunteers] = useState(initial?.acceptingVolunteers ?? true);
  const [acceptingSupportRequests, setAcceptingSupportRequests] = useState(
    initial?.acceptingSupportRequests ?? true
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      campaignName: campaignName.trim(),
      category,
      location: location.trim(),
      targetBeneficiaryGroup: targetBeneficiaryGroup.trim(),
      description: description.trim(),
      targetAmount,
      maxVolunteers,
      startDate,
      endDate,
      status: initial?.status || 'OPEN',
      acceptingDonations,
      acceptingVolunteers,
      acceptingSupportRequests,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-primary-700">CampaignEditorForm — UC 2.16</p>
            <h2 className="font-heading text-base font-bold text-slate-900">
              {initial ? `Chỉnh sửa chiến dịch (${initial.campaignId})` : 'Tạo chiến dịch từ thiện mới'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="ce-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Tên chiến dịch *
              </label>
              <input
                id="ce-name"
                type="text"
                required
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="VD: Xuân Yêu Thương — Trao Quà Tết Cho Hộ Nghèo 2027"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ce-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Phân loại *
              </label>
              <select
                id="ce-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="Giáo dục & Trẻ em">Giáo dục & Trẻ em</option>
                <option value="Cứu trợ thiên tai">Cứu trợ thiên tai</option>
                <option value="Y tế & Sức khỏe">Y tế & Sức khỏe</option>
                <option value="Cơ sở hạ tầng">Cơ sở hạ tầng</option>
                <option value="An sinh cộng đồng">An sinh cộng đồng</option>
              </select>
            </div>

            <div>
              <label htmlFor="ce-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Địa điểm triển khai *
              </label>
              <input
                id="ce-loc"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="VD: Hà Giang & Cao Bằng"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ce-target" className="block text-xs font-semibold text-slate-700 mb-1">
                Mục tiêu tài chính (VND) *
              </label>
              <input
                id="ce-target"
                type="number"
                min={1000000}
                step={1000000}
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="ce-maxv" className="block text-xs font-semibold text-slate-700 mb-1">
                Chỉ tiêu tình nguyện viên *
              </label>
              <input
                id="ce-maxv"
                type="number"
                min={1}
                required
                value={maxVolunteers}
                onChange={(e) => setMaxVolunteers(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="ce-start" className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày bắt đầu *
              </label>
              <input
                id="ce-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ce-end" className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày kết thúc *
              </label>
              <input
                id="ce-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ce-group" className="block text-xs font-semibold text-slate-700 mb-1">
                Nhóm đối tượng thụ hưởng *
              </label>
              <input
                id="ce-group"
                type="text"
                required
                value={targetBeneficiaryGroup}
                onChange={(e) => setTargetBeneficiaryGroup(e.target.value)}
                placeholder="VD: Hộ nghèo và trẻ em mồ côi vùng cao"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ce-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Mô tả chi tiết chiến dịch *
              </label>
              <textarea
                id="ce-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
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
                onChange={(e) => setAcceptingVolunteers(e.target.checked)}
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

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {initial ? 'Lưu cập nhật' : 'Tạo chiến dịch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
