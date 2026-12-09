import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { BarChart3, Download, FilePlus2, PlusCircle, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { downloadCsv, formatDateTime, formatVND } from '../../utils/format';

/** FinancialReportForm — Presentation Form (UC 2.17: Lập báo cáo tài chính & UC 2.20: Tổng hợp dữ liệu thu chi) */
export const FinancialReportForm: React.FC = () => {
  const { campaigns, expenses, financialReports, addExpense, createFinancialReport } = useAppStore();

  const [scope, setScope] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('2026-09-01');
  const [toDate, setToDate] = useState('2026-12-31');

  // Quick expense recording state
  const [expCampId, setExpCampId] = useState(campaigns[0]?.campaignId || '');
  const [expAmount, setExpAmount] = useState<number>(15000000);
  const [expPurpose, setExpPurpose] = useState('');

  // Live aggregation (AggregationThread — UC 2.20)
  const aggregated = useMemo(() => {
    const targetCampaigns = scope === 'ALL' ? campaigns : campaigns.filter((c) => c.campaignId === scope);
    const chartData = targetCampaigns.map((c) => {
      const expTotal = expenses
        .filter((e) => e.campaignId === c.campaignId)
        .reduce((s, e) => s + e.amount, 0);
      return {
        name: c.campaignId,
        fullName: c.campaignName,
        thu: Math.round(c.collectedAmount / 1000000),
        chi: Math.round(expTotal / 1000000),
        incomeRaw: c.collectedAmount,
        expenseRaw: expTotal,
        balanceRaw: c.collectedAmount - expTotal,
      };
    });

    const totalIncome = chartData.reduce((s, r) => s + r.incomeRaw, 0);
    const totalExpense = chartData.reduce((s, r) => s + r.expenseRaw, 0);
    return {
      chartData,
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    };
  }, [campaigns, expenses, scope]);

  const handleGenerateReport = (e: React.FormEvent) => {
    e.preventDefault();
    createFinancialReport(scope === 'ALL' ? 'ALL' : scope, fromDate, toDate);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expCampId || expAmount <= 0 || !expPurpose.trim()) return;
    addExpense(expCampId, expAmount, expPurpose.trim());
    setExpPurpose('');
  };

  const handleExportCsv = () => {
    downloadCsv(
      `bao-cao-tai-chinh-${fromDate}-den-${toDate}.csv`,
      ['Mã chiến dịch', 'Tên chiến dịch', 'Tổng thu (VND)', 'Tổng chi (VND)', 'Chênh lệch tồn quỹ (VND)'],
      aggregated.chartData.map((r) => [r.name, r.fullName, r.incomeRaw, r.expenseRaw, r.balanceRaw])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            FinancialReportForm — UC 2.17 & UC 2.20
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Tổng hợp thu – chi & Lập báo cáo tài chính
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary-600 text-primary-700 hover:bg-primary-50 text-sm font-semibold transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Xuất file CSV (ReportExportService)
        </button>
      </div>

      {/* Scope & Generate Report Bar */}
      <form
        onSubmit={handleGenerateReport}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label htmlFor="fr-scope" className="block text-xs font-semibold text-slate-600 mb-1">
            Phạm vi chiến dịch
          </label>
          <select
            id="fr-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">Toàn bộ chiến dịch ({campaigns.length})</option>
            {campaigns.map((c) => (
              <option key={c.campaignId} value={c.campaignId}>
                {c.campaignId} — {c.campaignName}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="fr-from" className="block text-xs font-semibold text-slate-600 mb-1">
            Từ ngày
          </label>
          <input
            id="fr-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="fr-to" className="block text-xs font-semibold text-slate-600 mb-1">
            Đến ngày
          </label>
          <input
            id="fr-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Lưu báo cáo
          </button>
        </div>
      </form>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng thu quyên góp</p>
            <p className="font-heading text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
              {formatVND(aggregated.totalIncome)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-cta-50 text-cta-600 flex items-center justify-center">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng chi đã hạch toán</p>
            <p className="font-heading text-xl font-bold text-cta-700 tabular-nums mt-0.5">
              {formatVND(aggregated.totalExpense)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Chênh lệch tồn quỹ đối soát</p>
            <p className="font-heading text-xl font-bold text-primary-900 tabular-nums mt-0.5">
              {formatVND(aggregated.balance)}
            </p>
          </div>
        </div>
      </div>

      {/* Grouped Bar Chart + Record Expense */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-base font-bold text-primary-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary-600" />
              Biểu đồ đối soát Thu – Chi theo chiến dịch (Triệu VND)
            </h2>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={aggregated.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    `${value.toLocaleString('vi-VN')} triệu ₫`,
                    name === 'thu' ? 'Tổng thu' : 'Tổng chi',
                  ]}
                />
                <Legend formatter={(v) => (v === 'thu' ? 'Tổng thu (Triệu VND)' : 'Tổng chi (Triệu VND)')} />
                <Bar dataKey="thu" fill="#0891B2" radius={[6, 6, 0, 0]} />
                <Bar dataKey="chi" fill="#F97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Add Expense quick panel */}
        <form
          onSubmit={handleAddExpense}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5"
        >
          <h2 className="font-heading text-base font-bold text-primary-900 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-cta-500" />
            Ghi nhận khoản chi mới (Expense)
          </h2>
          <div>
            <label htmlFor="exp-camp" className="block text-xs font-semibold text-slate-600 mb-1">
              Chiến dịch *
            </label>
            <select
              id="exp-camp"
              value={expCampId}
              onChange={(e) => setExpCampId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            >
              {campaigns.map((c) => (
                <option key={c.campaignId} value={c.campaignId}>
                  {c.campaignId} — {c.campaignName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="exp-amount" className="block text-xs font-semibold text-slate-600 mb-1">
              Số tiền chi (VND) *
            </label>
            <input
              id="exp-amount"
              type="number"
              min={100000}
              step={100000}
              required
              value={expAmount}
              onChange={(e) => setExpAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="exp-purpose" className="block text-xs font-semibold text-slate-600 mb-1">
              Mục đích chi & số hóa đơn *
            </label>
            <textarea
              id="exp-purpose"
              rows={3}
              required
              value={expPurpose}
              onChange={(e) => setExpPurpose(e.target.value)}
              placeholder="VD: Mua 300 thùng mì và nước sạch cứu trợ đợt 2 (HĐ VAT #00215)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-cta-500 hover:bg-cta-600 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Hạch toán khoản chi
          </button>
        </form>
      </div>

      {/* Saved Reports Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="font-heading text-sm font-bold text-primary-900">
            Lịch sử báo cáo tài chính đã lập ({financialReports.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase bg-white">
                <th className="py-3 px-4">Mã báo cáo</th>
                <th className="py-3 px-4">Phạm vi</th>
                <th className="py-3 px-4 text-right">Tổng thu</th>
                <th className="py-3 px-4 text-right">Tổng chi</th>
                <th className="py-3 px-4 text-right">Chênh lệch</th>
                <th className="py-3 px-4">Người lập & Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {financialReports.map((r) => (
                <tr key={r.reportId} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-primary-800">{r.reportId}</td>
                  <td className="py-3 px-4">
                    <p className="text-xs font-semibold text-slate-900">{r.campaignScope}</p>
                    <p className="text-[11px] text-slate-500">
                      Kỳ: {r.fromDate} → {r.toDate}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right text-xs font-bold text-emerald-700 tabular-nums">
                    {formatVND(r.totalIncome)}
                  </td>
                  <td className="py-3 px-4 text-right text-xs font-bold text-cta-700 tabular-nums">
                    {formatVND(r.totalExpense)}
                  </td>
                  <td className="py-3 px-4 text-right text-xs font-bold text-primary-900 tabular-nums">
                    {formatVND(r.balanceDifference)}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {r.createdBy}
                    <br />
                    <span className="text-[11px] text-slate-400">{formatDateTime(r.createdAt)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
