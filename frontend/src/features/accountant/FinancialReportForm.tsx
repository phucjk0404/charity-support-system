import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  BarChart3,
  Download,
  FilePlus2,
  PlusCircle,
  TrendingUp,
  TrendingDown,
  Wallet,
  Database,
  RefreshCw,
  AlertCircle,
  Loader2,
  Eye,
  X,
  CheckCircle2,
  ReceiptText,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { campaignApi } from '../../api/campaign.api';
import {
  AggregatedDonationItemDTO,
  AggregatedExpenseItemDTO,
  extractFinanceApiError,
  financeApi,
  FinancialReportDetailDTO,
  FinancialReportSummaryDTO,
  IncomeExpenseAggregationDTO,
} from '../../api/finance.api';
import { hasRealBackendJwt } from '../../api/volunteer.api';
import { Campaign } from '../../types/domain';
import { downloadCsv, formatDate, formatDateTime, formatVND } from '../../utils/format';

type ReconcileTab = 'DONATIONS' | 'EXPENSES';

/** FinancialReportForm — Presentation Form (UC 2.17: Lập báo cáo tài chính & UC 2.20: Tổng hợp dữ liệu thu chi) */
export const FinancialReportForm: React.FC = () => {
  const {
    campaigns: demoCampaigns,
    donations: demoDonations,
    expenses: demoExpenses,
    financialReports: demoReports,
    addExpense: addDemoExpense,
    createFinancialReport: createDemoReport,
    pushToast,
  } = useAppStore();

  const useRealApi = hasRealBackendJwt();

  const [campaignOptions, setCampaignOptions] = useState<Campaign[]>(demoCampaigns);
  const [scope, setScope] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('2026-10-01');
  const [toDate, setToDate] = useState('2026-12-31');

  const [aggregation, setAggregation] = useState<IncomeExpenseAggregationDTO | null>(null);
  const [reports, setReports] = useState<FinancialReportSummaryDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Tab đối soát giao dịch trước khi lập báo cáo (UC 2.17 + UC 2.20)
  const [reconcileTab, setReconcileTab] = useState<ReconcileTab>('DONATIONS');

  // Form ghi nhận khoản chi (Expense)
  const [expCampId, setExpCampId] = useState(demoCampaigns[0]?.campaignId || '');
  const [expAmount, setExpAmount] = useState<string>('15000000');
  const [expPurpose, setExpPurpose] = useState('');
  const [expError, setExpError] = useState('');
  const [submittingExpense, setSubmittingExpense] = useState(false);

  // Modal xác nhận lập báo cáo (Alt 3.17.2.2.4 — Nhân viên kế toán kiểm tra & xác nhận / hủy)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  // Modal xem chi tiết báo cáo đã lưu & tải CSV
  const [detailModal, setDetailModal] = useState<FinancialReportDetailDTO | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const buildDemoAggregation = useCallback((): IncomeExpenseAggregationDTO => {
    const targetCampaigns =
      scope === 'ALL' ? demoCampaigns : demoCampaigns.filter((c) => c.campaignId === scope);
    const campNameMap = new Map(demoCampaigns.map((c) => [c.campaignId, c.campaignName]));

    const inRange = (iso: string) => {
      if (!iso) return false;
      const day = iso.slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    };

    const filteredDonations: AggregatedDonationItemDTO[] = demoDonations
      .filter(
        (d) =>
          d.confirmed &&
          (scope === 'ALL' || d.campaignId === scope) &&
          inRange(d.donatedAt)
      )
      .map((d) => ({
        donationId: d.donationId,
        campaignId: d.campaignId,
        campaignName: campNameMap.get(d.campaignId) || d.campaignId,
        donorAccountId: d.donorAccountId,
        donorName: d.donorName,
        transactionId: d.transactionId,
        amount: d.amount,
        message: d.message || null,
        donatedAt: d.donatedAt,
      }));

    const filteredExpenses: AggregatedExpenseItemDTO[] = demoExpenses
      .filter((e) => (scope === 'ALL' || e.campaignId === scope) && inRange(e.recordedAt))
      .map((e) => ({
        expenseId: e.expenseId,
        campaignId: e.campaignId,
        campaignName: campNameMap.get(e.campaignId) || e.campaignId,
        amount: e.amount,
        purpose: e.purpose,
        recordedAt: e.recordedAt,
        recordedBy: e.recordedBy,
        recordedByName: e.recordedBy,
      }));

    const campaignBreakdowns = targetCampaigns.map((c) => {
      const cDons = filteredDonations.filter((d) => d.campaignId === c.campaignId);
      const cExps = filteredExpenses.filter((e) => e.campaignId === c.campaignId);
      const totalIncome = cDons.reduce((s, d) => s + d.amount, 0);
      const totalExpense = cExps.reduce((s, e) => s + e.amount, 0);
      return {
        campaignId: c.campaignId,
        campaignName: c.campaignName,
        totalIncome,
        totalExpense,
        balanceDifference: totalIncome - totalExpense,
        donationCount: cDons.length,
        expenseCount: cExps.length,
      };
    });

    const totalIncome = filteredDonations.reduce((s, d) => s + d.amount, 0);
    const totalExpense = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const resolvedScope =
      scope === 'ALL'
        ? `Toàn bộ chiến dịch (${targetCampaigns.length})`
        : `${scope} — ${campNameMap.get(scope) || scope}`;

    return {
      campaignId: scope,
      campaignScope: resolvedScope,
      fromDate: fromDate || null,
      toDate: toDate || null,
      campaignCount: targetCampaigns.length,
      totalIncome,
      totalExpense,
      balanceDifference: totalIncome - totalExpense,
      donationCount: filteredDonations.length,
      expenseCount: filteredExpenses.length,
      hasData: filteredDonations.length > 0 || filteredExpenses.length > 0,
      campaignBreakdowns,
      donations: filteredDonations,
      expenses: filteredExpenses,
    };
  }, [demoCampaigns, demoDonations, demoExpenses, scope, fromDate, toDate]);

  const loadData = useCallback(async () => {
    setError('');
    if (dateRangeInvalid) {
      setError('Ngày bắt đầu không được sau ngày kết thúc. Vui lòng điều chỉnh khoảng thời gian.');
      return;
    }

    if (!useRealApi) {
      setCampaignOptions(demoCampaigns);
      if (!expCampId && demoCampaigns[0]) setExpCampId(demoCampaigns[0].campaignId);
      setAggregation(buildDemoAggregation());
      setReports(
        demoReports.map((r) => ({
          reportId: r.reportId,
          campaignScope: r.campaignScope,
          fromDate: r.fromDate,
          toDate: r.toDate,
          totalIncome: r.totalIncome,
          totalExpense: r.totalExpense,
          balanceDifference: r.balanceDifference,
          createdAt: r.createdAt,
          createdBy: r.createdBy,
          createdByName: r.createdBy,
          donationCount: 0,
          expenseCount: 0,
        }))
      );
      return;
    }

    setLoading(true);
    try {
      const [aggRes, rptRes, campRes] = await Promise.all([
        financeApi.aggregate({ campaignId: scope, fromDate, toDate }),
        financeApi.listReports(),
        campaignApi.search(),
      ]);
      setAggregation(aggRes.data || null);
      setReports(rptRes.data || []);
      const camps: Campaign[] = (campRes.data || []).map((c) => ({
        ...c,
        coverGradient: c.coverGradient ?? '',
      }));
      setCampaignOptions(camps);
      if (!expCampId && camps[0]) setExpCampId(camps[0].campaignId);
    } catch (err) {
      setError(extractFinanceApiError(err, 'Không thể tải dữ liệu tổng hợp thu – chi.'));
    } finally {
      setLoading(false);
    }
  }, [
    useRealApi,
    dateRangeInvalid,
    scope,
    fromDate,
    toDate,
    demoCampaigns,
    demoReports,
    expCampId,
    buildDemoAggregation,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const chartData = useMemo(() => {
    return (aggregation?.campaignBreakdowns || []).map((b) => ({
      name: b.campaignId,
      fullName: b.campaignName,
      thu: Math.round((b.totalIncome / 1_000_000) * 10) / 10,
      chi: Math.round((b.totalExpense / 1_000_000) * 10) / 10,
      incomeRaw: b.totalIncome,
      expenseRaw: b.totalExpense,
      balanceRaw: b.balanceDifference,
    }));
  }, [aggregation]);

  const handleRequestGenerateReport = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fromDate || !toDate) {
      setError('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc kỳ báo cáo.');
      return;
    }
    if (dateRangeInvalid) {
      setError('Ngày bắt đầu không được sau ngày kết thúc.');
      return;
    }
    if (!aggregation || !aggregation.hasData) {
      setError('Không có dữ liệu thu, chi nào trong phạm vi và khoảng thời gian báo cáo đã chọn.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmGenerateReport = async () => {
    setError('');
    if (!useRealApi) {
      createDemoReport(scope === 'ALL' ? 'ALL' : scope, fromDate, toDate);
      setConfirmOpen(false);
      return;
    }

    setSavingReport(true);
    try {
      const res = await financeApi.generateReport({
        campaignId: scope,
        campaignScope: aggregation?.campaignScope,
        fromDate,
        toDate,
      });
      pushToast({
        type: 'success',
        title: 'Lập và lưu báo cáo tài chính thành công',
        description: res.data
          ? `${res.data.reportId} (${res.data.donationCount} khoản thu, ${res.data.expenseCount} khoản chi)`
          : undefined,
      });
      setConfirmOpen(false);
      await loadData();
    } catch (err) {
      setError(extractFinanceApiError(err, 'Không thể lập báo cáo tài chính.'));
      setConfirmOpen(false);
    } finally {
      setSavingReport(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpError('');
    const parsed = Number(expAmount);
    if (!expCampId) {
      setExpError('Vui lòng chọn chiến dịch.');
      return;
    }
    if (Number.isNaN(parsed) || parsed <= 0) {
      setExpError('Số tiền chi phải lớn hơn 0 VND.');
      return;
    }
    if (!expPurpose.trim()) {
      setExpError('Vui lòng nhập mục đích chi và số hóa đơn.');
      return;
    }

    if (!useRealApi) {
      addDemoExpense(expCampId, parsed, expPurpose.trim());
      setExpPurpose('');
      return;
    }

    setSubmittingExpense(true);
    try {
      await financeApi.recordExpense({
        campaignId: expCampId,
        amount: parsed,
        purpose: expPurpose.trim(),
      });
      pushToast({
        type: 'success',
        title: 'Đã hạch toán khoản chi mới',
        description: `${expCampId} — ${formatVND(parsed)}`,
      });
      setExpPurpose('');
      await loadData();
    } catch (err) {
      setExpError(extractFinanceApiError(err, 'Không thể ghi nhận khoản chi.'));
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleOpenReportDetail = async (report: FinancialReportSummaryDTO) => {
    if (!useRealApi) {
      setDetailModal({
        ...report,
        donations: aggregation?.donations || [],
        expenses: aggregation?.expenses || [],
      });
      return;
    }

    setLoadingDetailId(report.reportId);
    try {
      const res = await financeApi.getReportDetail(report.reportId);
      setDetailModal(res.data || null);
    } catch (err) {
      setError(extractFinanceApiError(err, 'Không thể tải chi tiết báo cáo tài chính.'));
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleExportSavedReportCsv = async (report: FinancialReportSummaryDTO) => {
    if (!useRealApi) {
      downloadCsv(
        `${report.reportId}.csv`,
        ['Mã báo cáo', 'Phạm vi', 'Từ ngày', 'Đến ngày', 'Tổng thu (VND)', 'Tổng chi (VND)', 'Chênh lệch (VND)', 'Người lập'],
        [[
          report.reportId,
          report.campaignScope,
          report.fromDate,
          report.toDate,
          report.totalIncome,
          report.totalExpense,
          report.balanceDifference,
          report.createdByName || report.createdBy,
        ]]
      );
      return;
    }

    setExportingId(report.reportId);
    try {
      const blob = await financeApi.exportReportCsvBlob(report.reportId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${report.reportId}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      pushToast({
        type: 'success',
        title: 'Đã xuất file CSV từ Backend',
        description: `${report.reportId}.csv (UTF-8 BOM)`,
      });
    } catch (err) {
      setError(extractFinanceApiError(err, 'Không thể xuất file CSV cho báo cáo này.'));
    } finally {
      setExportingId(null);
    }
  };

  const handleExportCurrentAggregationCsv = () => {
    downloadCsv(
      `tong-hop-thu-chi-${fromDate}-den-${toDate}.csv`,
      ['Mã chiến dịch', 'Tên chiến dịch', 'Số khoản thu', 'Tổng thu (VND)', 'Số khoản chi', 'Tổng chi (VND)', 'Chênh lệch tồn quỹ (VND)'],
      (aggregation?.campaignBreakdowns || []).map((b) => [
        b.campaignId,
        b.campaignName,
        b.donationCount,
        b.totalIncome,
        b.expenseCount,
        b.totalExpense,
        b.balanceDifference,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold">
              FinancialReportForm — UC 2.17 &amp; UC 2.20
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
            Tổng hợp thu – chi &amp; Lập báo cáo tài chính
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tổng hợp chỉ tính các khoản quyên góp đã xác nhận thành công (confirmed) và khoản chi trong đúng kỳ báo cáo.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCurrentAggregationCsv}
            disabled={!aggregation || !aggregation.hasData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary-600 text-primary-700 hover:bg-primary-50 disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Xuất bảng tổng hợp CSV
          </button>
        </div>
      </div>

      {/* Scope & Generate Report Bar */}
      <form
        onSubmit={handleRequestGenerateReport}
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
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
          >
            <option value="ALL">Toàn bộ chiến dịch ({campaignOptions.length})</option>
            {campaignOptions.map((c) => (
              <option key={c.campaignId} value={c.campaignId}>
                {c.campaignId} — {c.campaignName}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="fr-from" className="block text-xs font-semibold text-slate-600 mb-1">
            Từ ngày *
          </label>
          <input
            id="fr-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              dateRangeInvalid
                ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
            }`}
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="fr-to" className="block text-xs font-semibold text-slate-600 mb-1">
            Đến ngày *
          </label>
          <input
            id="fr-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              dateRangeInvalid
                ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
            }`}
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={loading || dateRangeInvalid || !aggregation?.hasData}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Lập báo cáo
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!error && aggregation && !aggregation.hasData && (
        <div className="flex items-center gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            Không có giao dịch quyên góp đã xác nhận hoặc khoản chi nào trong phạm vi và khoảng thời gian đã chọn. Vui lòng thay đổi phạm vi để lập báo cáo.
          </span>
        </div>
      )}

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">
              Tổng thu quyên góp ({aggregation?.donationCount ?? 0} giao dịch)
            </p>
            <p className="font-heading text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
              {formatVND(aggregation?.totalIncome ?? 0)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-cta-50 text-cta-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">
              Tổng chi đã hạch toán ({aggregation?.expenseCount ?? 0} khoản chi)
            </p>
            <p className="font-heading text-xl font-bold text-cta-700 tabular-nums mt-0.5">
              {formatVND(aggregation?.totalExpense ?? 0)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Chênh lệch thu – chi trong kỳ</p>
            <p className="font-heading text-xl font-bold text-primary-900 tabular-nums mt-0.5">
              {formatVND(aggregation?.balanceDifference ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Grouped Bar Chart + Record Expense */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="font-heading text-base font-bold text-primary-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary-600" />
              Biểu đồ đối soát Thu – Chi trong kỳ (Triệu VND)
            </h2>
            <span className="text-xs text-slate-500">
              {fromDate} → {toDate}
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
          noValidate
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5"
        >
          <h2 className="font-heading text-base font-bold text-primary-900 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-cta-500" />
            Ghi nhận khoản chi mới (Expense)
          </h2>
          {expError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{expError}</span>
            </div>
          )}
          <div>
            <label htmlFor="exp-camp" className="block text-xs font-semibold text-slate-600 mb-1">
              Chiến dịch *
            </label>
            <select
              id="exp-camp"
              value={expCampId}
              onChange={(e) => {
                setExpCampId(e.target.value);
                setExpError('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            >
              {campaignOptions.map((c) => (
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
              min={1000}
              step={100000}
              value={expAmount}
              onChange={(e) => {
                setExpAmount(e.target.value);
                setExpError('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="exp-purpose" className="block text-xs font-semibold text-slate-600 mb-1">
              Mục đích chi &amp; số hóa đơn *
            </label>
            <textarea
              id="exp-purpose"
              rows={3}
              value={expPurpose}
              onChange={(e) => {
                setExpPurpose(e.target.value);
                setExpError('');
              }}
              placeholder="VD: Mua 300 thùng mì và nước sạch cứu trợ đợt 2 (HĐ VAT #00215)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submittingExpense}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-cta-500 hover:bg-cta-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {submittingExpense ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Hạch toán khoản chi
          </button>
        </form>
      </div>

      {/* Transaction Reconciliation Panel (UC 2.17 + UC 2.20: Kiểm tra & đối soát giao dịch trước khi xác nhận) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-bold text-primary-900 flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-primary-600" />
            Chi tiết giao dịch đối soát trong kỳ (UC 2.20)
          </h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setReconcileTab('DONATIONS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                reconcileTab === 'DONATIONS'
                  ? 'bg-primary-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Quyên góp đã xác nhận ({aggregation?.donationCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setReconcileTab('EXPENSES')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                reconcileTab === 'EXPENSES'
                  ? 'bg-primary-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Khoản chi hạch toán ({aggregation?.expenseCount ?? 0})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {reconcileTab === 'DONATIONS' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-slate-600 font-semibold uppercase">
                  <th className="py-3 px-4">Mã quyên góp</th>
                  <th className="py-3 px-4">Chiến dịch</th>
                  <th className="py-3 px-4">Nhà hảo tâm</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(aggregation?.donations || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Không có khoản quyên góp đã xác nhận nào trong kỳ báo cáo này.
                    </td>
                  </tr>
                ) : (
                  (aggregation?.donations || []).map((d) => (
                    <tr key={d.donationId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-primary-800">
                        {d.donationId}
                        <span className="block text-[10px] text-slate-400">{d.transactionId}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900">{d.campaignName}</span>
                        <span className="block text-[11px] text-slate-500">{d.campaignId}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{d.donorName}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(d.donatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        +{formatVND(d.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-slate-600 font-semibold uppercase">
                  <th className="py-3 px-4">Mã chi</th>
                  <th className="py-3 px-4">Chiến dịch</th>
                  <th className="py-3 px-4">Mục đích chi</th>
                  <th className="py-3 px-4">Người hạch toán &amp; Thời gian</th>
                  <th className="py-3 px-4 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(aggregation?.expenses || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Không có khoản chi nào được ghi nhận trong kỳ báo cáo này.
                    </td>
                  </tr>
                ) : (
                  (aggregation?.expenses || []).map((e) => (
                    <tr key={e.expenseId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                        {e.expenseId}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900">{e.campaignName}</span>
                        <span className="block text-[11px] text-slate-500">{e.campaignId}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs">{e.purpose}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {e.recordedByName || e.recordedBy}
                        <span className="block text-[11px] text-slate-400">
                          {formatDateTime(e.recordedAt)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-cta-700 tabular-nums">
                        -{formatVND(e.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Saved Reports Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="font-heading text-sm font-bold text-primary-900">
            Lịch sử báo cáo tài chính đã lưu ({reports.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase bg-white">
                <th className="py-3 px-4">Mã báo cáo</th>
                <th className="py-3 px-4">Phạm vi &amp; Kỳ</th>
                <th className="py-3 px-4 text-right">Tổng thu</th>
                <th className="py-3 px-4 text-right">Tổng chi</th>
                <th className="py-3 px-4 text-right">Chênh lệch</th>
                <th className="py-3 px-4">Người lập</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    Chưa có báo cáo tài chính nào được lưu. Chọn phạm vi và bấm &ldquo;Lập báo cáo&rdquo; để tạo mới.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.reportId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-primary-800">
                      {r.reportId}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold text-slate-900">{r.campaignScope}</p>
                      <p className="text-[11px] text-slate-500">
                        Kỳ: {formatDate(r.fromDate)} → {formatDate(r.toDate)}
                        {useRealApi ? ` • ${r.donationCount} thu / ${r.expenseCount} chi` : ''}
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
                      {r.createdByName || r.createdBy}
                      <br />
                      <span className="text-[11px] text-slate-400">{formatDateTime(r.createdAt)}</span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenReportDetail(r)}
                        disabled={loadingDetailId === r.reportId}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                      >
                        {loadingDetailId === r.reportId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        Chi tiết
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSavedReportCsv(r)}
                        disabled={exportingId === r.reportId}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-primary-200 bg-primary-50/60 hover:bg-primary-100 text-xs font-semibold text-primary-800 transition-colors cursor-pointer"
                      >
                        {exportingId === r.reportId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        CSV
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Generate Report Modal (UC 2.17 Alt 3.17.2.2.4) */}
      {confirmOpen && aggregation && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-report-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-primary-900">
                <CheckCircle2 className="w-5 h-5 text-primary-600" />
                <h2 id="confirm-report-title" className="font-heading text-base font-bold">
                  Xác nhận đối soát &amp; Lưu báo cáo tài chính
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={savingReport}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <div className="space-y-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p>
                  <span className="text-slate-500">Phạm vi:</span>{' '}
                  <strong className="text-slate-900">{aggregation.campaignScope}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Kỳ báo cáo:</span>{' '}
                  <strong className="text-slate-900">
                    {fromDate} → {toDate}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Số giao dịch đối soát:</span>{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {aggregation.donationCount} khoản thu xác nhận • {aggregation.expenseCount} khoản chi
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-[11px] text-emerald-700 font-medium">Tổng thu</p>
                  <p className="font-heading text-xs font-bold text-emerald-800 tabular-nums mt-0.5">
                    {formatVND(aggregation.totalIncome)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-cta-50 border border-cta-100">
                  <p className="text-[11px] text-cta-700 font-medium">Tổng chi</p>
                  <p className="font-heading text-xs font-bold text-cta-800 tabular-nums mt-0.5">
                    {formatVND(aggregation.totalExpense)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-primary-50 border border-primary-100">
                  <p className="text-[11px] text-primary-700 font-medium">Chênh lệch</p>
                  <p className="font-heading text-xs font-bold text-primary-900 tabular-nums mt-0.5">
                    {formatVND(aggregation.balanceDifference)}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Hệ thống sẽ lưu báo cáo kèm liên kết cố định tới từng giao dịch trong{' '}
                <code>financial_report_donation</code> và <code>financial_report_expense</code> để phục vụ tra cứu và đối chiếu sau này.
              </p>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={savingReport}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Hủy (chưa khớp số liệu)
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateReport}
                disabled={savingReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {savingReport ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FilePlus2 className="w-3.5 h-3.5" />
                )}
                Xác nhận lưu báo cáo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Detail Modal (UC 2.17 Audit Trail) */}
      {detailModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-xl border border-slate-200 overflow-hidden my-8">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-primary-700">
                  Chi tiết báo cáo tài chính — UC 2.17
                </p>
                <h2 id="report-detail-title" className="font-heading text-base font-bold text-slate-900">
                  {detailModal.reportId} • {detailModal.campaignScope}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-emerald-700 font-medium">Tổng thu</p>
                  <p className="font-heading text-base font-bold text-emerald-800 tabular-nums mt-0.5">
                    {formatVND(detailModal.totalIncome)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-cta-50 border border-cta-100">
                  <p className="text-cta-700 font-medium">Tổng chi</p>
                  <p className="font-heading text-base font-bold text-cta-800 tabular-nums mt-0.5">
                    {formatVND(detailModal.totalExpense)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100">
                  <p className="text-primary-700 font-medium">Chênh lệch</p>
                  <p className="font-heading text-base font-bold text-primary-900 tabular-nums mt-0.5">
                    {formatVND(detailModal.balanceDifference)}
                  </p>
                </div>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                <span>
                  Kỳ: <strong>{formatDate(detailModal.fromDate)}</strong> →{' '}
                  <strong>{formatDate(detailModal.toDate)}</strong>
                </span>
                <span>
                  Người lập: <strong>{detailModal.createdByName || detailModal.createdBy}</strong>
                </span>
                <span>
                  Thời gian lập: <strong>{formatDateTime(detailModal.createdAt)}</strong>
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                  Khoản quyên góp liên kết ({detailModal.donations.length})
                </h3>
                {detailModal.donations.length === 0 ? (
                  <p className="text-xs text-slate-500">Không có khoản quyên góp liên kết.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detailModal.donations.map((d) => (
                      <div
                        key={d.donationId}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-emerald-50/40 border border-emerald-100 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-primary-800">{d.donationId}</span>{' '}
                          — <span className="font-medium text-slate-900">{d.donorName}</span>
                          <span className="block text-[11px] text-slate-500">
                            {d.campaignName} • {formatDateTime(d.donatedAt)}
                          </span>
                        </div>
                        <span className="font-bold text-emerald-700 tabular-nums shrink-0">
                          +{formatVND(d.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                  Khoản chi liên kết ({detailModal.expenses.length})
                </h3>
                {detailModal.expenses.length === 0 ? (
                  <p className="text-xs text-slate-500">Không có khoản chi liên kết.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detailModal.expenses.map((e) => (
                      <div
                        key={e.expenseId}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-800">{e.expenseId}</span>{' '}
                          — <span className="font-medium text-slate-900">{e.purpose}</span>
                          <span className="block text-[11px] text-slate-500">
                            {e.campaignName} • {e.recordedByName || e.recordedBy} •{' '}
                            {formatDateTime(e.recordedAt)}
                          </span>
                        </div>
                        <span className="font-bold text-cta-700 tabular-nums shrink-0">
                          -{formatVND(e.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleExportSavedReportCsv(detailModal)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải file CSV
              </button>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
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
