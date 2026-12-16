import React from 'react';
import { Search, RotateCcw, Loader2 } from 'lucide-react';

interface CampaignSearchFormProps {
  keyword: string;
  category: string;
  status: string;
  categories: string[];
  onKeywordChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onReset: () => void;
  loading?: boolean;
  subtitle?: string;
}

export const CampaignSearchForm: React.FC<CampaignSearchFormProps> = ({
  keyword,
  category,
  status,
  categories,
  onKeywordChange,
  onCategoryChange,
  onStatusChange,
  onReset,
  loading = false,
}) => {
  const hasFilter = Boolean(keyword.trim() || category !== 'ALL' || status !== 'ALL');

  return (
    <div className="bg-white rounded-xl border border-[#E5E7E2] p-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5">
          <label htmlFor="cs-keyword" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Tìm kiếm chiến dịch
          </label>
          <div className="relative">
            {loading ? (
              <Loader2 className="w-4 h-4 text-[#174A3A] absolute left-3 top-1/2 -translate-y-1/2 animate-spin" />
            ) : (
              <Search className="w-4 h-4 text-[#606B65] absolute left-3 top-1/2 -translate-y-1/2" />
            )}
            <input
              id="cs-keyword"
              type="text"
              value={keyword}
              onChange={(e) => onKeywordChange(e.target.value)}
              placeholder="Tên chiến dịch, địa phương hoặc nhóm thụ hưởng..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] placeholder:text-[#606B65]/70 focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="cs-category" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Lĩnh vực hỗ trợ
          </label>
          <select
            id="cs-category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7E2] text-sm text-[#202722] bg-white focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
          >
            <option value="ALL">Tất cả lĩnh vực</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="cs-status" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Trạng thái
          </label>
          <select
            id="cs-status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7E2] text-sm text-[#202722] bg-white focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="OPEN">Đang tiếp nhận</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="CLOSED">Đã đóng</option>
          </select>
        </div>

        <div className="md:col-span-1">
          <button
            type="button"
            onClick={onReset}
            disabled={!hasFilter}
            title="Đặt lại bộ lọc"
            aria-label="Đặt lại bộ lọc"
            className="w-full h-[42px] inline-flex items-center justify-center rounded-lg border border-[#E5E7E2] text-[#606B65] hover:bg-[#FAF9F6] hover:text-[#202722] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
