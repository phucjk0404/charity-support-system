import React, { useState } from 'react';
import { Plus, Pencil, Ban, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../context/AppStoreContext';
import { Campaign } from '../../types/domain';
import { calcPercent, formatDate, formatVND } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { CampaignEditorForm } from './CampaignEditorForm';

/** CampaignManagementForm — Presentation Form (UC 2.16: Quản lý chiến dịch) */
export const CampaignManagementForm: React.FC = () => {
  const { campaigns, createCampaign, updateCampaign, closeCampaign } = useAppStore();
  const [editorTarget, setEditorTarget] = useState<Campaign | null | undefined>(undefined);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            CampaignManagementForm — UC 2.16
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Quản lý chiến dịch từ thiện</h1>
        </div>
        <button
          type="button"
          onClick={() => setEditorTarget(null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tạo chiến dịch mới
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Chiến dịch</th>
                <th className="py-3.5 px-4">Tiến độ quỹ</th>
                <th className="py-3.5 px-4">TNV</th>
                <th className="py-3.5 px-4">Thời hạn</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaigns.map((c) => {
                const pct = calcPercent(c.collectedAmount, c.targetAmount);
                return (
                  <tr key={c.campaignId} className="hover:bg-slate-50/70">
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
                      <p className="text-[11px] text-slate-500">Mục tiêu: {formatVND(c.targetAmount)}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 tabular-nums">
                      {c.approvedVolunteers}/{c.maxVolunteers}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(c.endDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        to={`/campaigns/${c.campaignId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setEditorTarget(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Sửa
                      </button>
                      {c.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => closeCampaign(c.campaignId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Đóng
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editorTarget !== undefined && (
        <CampaignEditorForm
          initial={editorTarget}
          onSubmit={(data) => {
            if (editorTarget) {
              updateCampaign(editorTarget.campaignId, data);
            } else {
              createCampaign(data);
            }
          }}
          onClose={() => setEditorTarget(undefined)}
        />
      )}
    </div>
  );
};
