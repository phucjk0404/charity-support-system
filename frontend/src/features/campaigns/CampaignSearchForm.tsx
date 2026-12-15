import React from 'react';
import { Search, SlidersHorizontal, RotateCcw, Loader2 } from 'lucide-react';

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

/** CampaignSearchForm — Presentation Form (UC 2.4 & UC 2.16: Tìm kiếm & lọc chiến dịch) */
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
  subtitle = 'CampaignSearchForm — Phản hồi truy vấn < 2 giây (UC 2.4)',
}) => {
  const hasFilter = Boolean(keyword.trim() || category !== 'ALL' || status !== 'ALL');

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5">
          <label htmlFor="cs-keyword" className="block text-xs font-semibold text-slate-600 mb-1">
            Từ khóa tìm kiếm
          </label>
          <div className="relative">
            {loading ? (
              <Loader2 className="w-4 h-4 text-primary-600 absolute left-3 top-1/2 -translate-y-1/2 animate-spin" />
            ) : (
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            )}
            <input
              id="cs-keyword"
              type="text"
              value={keyword}
              onChange={(e) => onKeywordChange(e.target.value)}
              placeholder="Tên chiến dịch, mã CD, địa điểm, đối tượng hỗ trợ..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="cs-category" className="block text-xs font-semibold text-slate-600 mb-1">
            Danh mục chiến dịch
          </label>
          <select
            id="cs-category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
          >
            <option value="ALL">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="cs-status" className="block text-xs font-semibold text-slate-600 mb-1">
            Trạng thái tiếp nhận
          </label>
          <select
            id="cs-status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="OPEN">Đang tiếp nhận</option>
            <option value="COMPLETED">Đã hoàn thành</option>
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
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed text-sm font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between flex-wrap gap-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-primary-600" />
          <span>{subtitle}</span>
        </span>
        {hasFilter && (
          <button
            type="button"
            onClick={onReset}
            className="text-primary-700 hover:text-primary-800 font-semibold cursor-pointer"
          >
            Xóa điều kiện lọc
          </button>
        )}
      </div>
    </div>
  );
};
