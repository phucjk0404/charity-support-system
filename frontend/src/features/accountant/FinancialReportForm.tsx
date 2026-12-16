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
  Download,
  FilePlus2,
  RefreshCw,
  AlertCircle,
  Loader2,
  Eye,
  X,
  CheckCircle2,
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

  const [reconcileTab, setReconcileTab] = useState<ReconcileTab>('DONATIONS');

  const [expCampId, setExpCampId] = useState(demoCampaigns[0]?.campaignId || '');
  const [expAmount, setExpAmount] = useState<string>('15000000');
  const [expPurpose, setExpPurpose] = useState('');
  const [expError, setExpError] = useState('');
  const [submittingExpense, setSubmittingExpense] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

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
    void loadData();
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
        title: 'Đã lưu báo cáo tài chính',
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
        title: 'Đã tải xuống báo cáo CSV',
        description: `${report.reportId}.csv`,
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#202722]">
            Báo cáo tài chính &amp; Đối soát thu chi
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Tổng hợp các khoản quyên góp đã xác nhận và chi phí giải ngân theo từng kỳ kế toán.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCurrentAggregationCsv}
            disabled={!aggregation || !aggregation.hasData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#174A3A] text-[#174A3A] hover:bg-[#EDF4F1] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Xuất bảng tổng hợp CSV
          </button>
        </div>
      </div>

      {/* Period & Scope Controls */}
      <form
        onSubmit={handleRequestGenerateReport}
        className="bg-white rounded-xl border border-[#E5E7E2] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label htmlFor="fr-scope" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Phạm vi chiến dịch
          </label>
          <select
            id="fr-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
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
          <label htmlFor="fr-from" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Từ ngày <span className="text-[#A62C2B]">*</span>
          </label>
          <input
            id="fr-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm bg-white text-[#202722] focus:outline-none ${
              dateRangeInvalid ? 'border-[#A62C2B]' : 'border-[#E5E7E2] focus:border-[#174A3A]'
            }`}
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="fr-to" className="block text-xs font-medium text-[#606B65] mb-1.5">
            Đến ngày <span className="text-[#A62C2B]">*</span>
          </label>
          <input
            id="fr-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className={`w-full px-3 py-2 rounded-lg border text-sm bg-white text-[#202722] focus:outline-none ${
              dateRangeInvalid ? 'border-[#A62C2B]' : 'border-[#E5E7E2] focus:border-[#174A3A]'
            }`}
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={loading || dateRangeInvalid || !aggregation?.hasData}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Lập báo cáo
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B] text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!error && aggregation && !aggregation.hasData && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-[#FBF5EC] border border-[#E8D5BA] text-[#9A5B13] text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Không có giao dịch quyên góp đã xác nhận hoặc khoản chi nào trong phạm vi và khoảng thời gian đã chọn.
          </span>
        </div>
      )}

      {/* Financial Summary Ledger Strip */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E7E2]">
        <div className="p-5">
          <p className="text-xs text-[#606B65]">
            Tổng thu đã đối soát ({aggregation?.donationCount ?? 0} giao dịch)
          </p>
          <p className="font-editorial text-2xl font-semibold text-[#174A3A] tabular-nums mt-1">
            {formatVND(aggregation?.totalIncome ?? 0)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">
            Tổng chi đã giải ngân ({aggregation?.expenseCount ?? 0} khoản chi)
          </p>
          <p className="font-editorial text-2xl font-semibold text-[#C65D32] tabular-nums mt-1">
            {formatVND(aggregation?.totalExpense ?? 0)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#606B65]">Số dư tồn quỹ trong kỳ</p>
          <p className="font-editorial text-2xl font-semibold text-[#202722] tabular-nums mt-1">
            {formatVND(aggregation?.balanceDifference ?? 0)}
          </p>
        </div>
      </div>

      {/* Bar Chart + Record Expense */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white rounded-xl border border-[#E5E7E2] p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="font-editorial text-base font-semibold text-[#202722]">
              Biểu đồ đối soát thu – chi theo chiến dịch (Triệu VND)
            </h2>
            <span className="text-xs text-[#606B65] tabular-nums">
              {fromDate} đến {toDate}
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7E2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#606B65' }} axisLine={{ stroke: '#E5E7E2' }} />
                <YAxis tick={{ fontSize: 12, fill: '#606B65' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E7E2',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#202722',
                  }}
                  formatter={(value: number, name: string) => [
                    `${value.toLocaleString('vi-VN')} triệu đ`,
                    name === 'thu' ? 'Tổng thu' : 'Tổng chi',
                  ]}
                />
                <Legend formatter={(v) => (v === 'thu' ? 'Tổng thu (Triệu VND)' : 'Tổng chi (Triệu VND)')} />
                <Bar dataKey="thu" fill="#174A3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="chi" fill="#C65D32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Record Expense Panel */}
        <form
          onSubmit={handleAddExpense}
          noValidate
          className="bg-white rounded-xl border border-[#E5E7E2] p-5 space-y-4"
        >
          <div>
            <h2 className="font-editorial text-base font-semibold text-[#202722]">
              Ghi nhận khoản chi mới
            </h2>
            <p className="text-xs text-[#606B65] mt-0.5">
              Hạch toán chứng từ giải ngân trực tiếp vào sổ chi của chiến dịch.
            </p>
          </div>

          {expError && (
            <div className="p-2.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B] text-xs flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{expError}</span>
            </div>
          )}

          <div>
            <label htmlFor="exp-camp" className="block text-xs font-medium text-[#202722] mb-1">
              Chiến dịch <span className="text-[#A62C2B]">*</span>
            </label>
            <select
              id="exp-camp"
              value={expCampId}
              onChange={(e) => {
                setExpCampId(e.target.value);
                setExpError('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs text-[#202722] focus:outline-none focus:border-[#174A3A]"
            >
              {campaignOptions.map((c) => (
                <option key={c.campaignId} value={c.campaignId}>
                  {c.campaignId} — {c.campaignName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-amount" className="block text-xs font-medium text-[#202722] mb-1">
              Số tiền chi (VND) <span className="text-[#A62C2B]">*</span>
            </label>
            <input
              id="exp-amount"
              type="number"
              min={1000}
              step={1000}
              value={expAmount}
              onChange={(e) => {
                setExpAmount(e.target.value);
                setExpError('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm font-semibold text-[#202722] tabular-nums focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <div>
            <label htmlFor="exp-purpose" className="block text-xs font-medium text-[#202722] mb-1">
              Mục đích chi và số hóa đơn <span className="text-[#A62C2B]">*</span>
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
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs text-[#202722] focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <button
            type="submit"
            disabled={submittingExpense}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {submittingExpense ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Hạch toán khoản chi
          </button>
        </form>
      </div>

      {/* Transaction Reconciliation Ledger */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7E2] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-base font-semibold text-[#202722]">
            Sổ chi tiết giao dịch trong kỳ
          </h2>
          <div className="inline-flex gap-1 p-1 rounded-lg bg-white border border-[#E5E7E2]">
            <button
              type="button"
              onClick={() => setReconcileTab('DONATIONS')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                reconcileTab === 'DONATIONS'
                  ? 'bg-[#174A3A] text-white'
                  : 'text-[#606B65] hover:text-[#202722]'
              }`}
            >
              Khoản thu đã xác nhận ({aggregation?.donationCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setReconcileTab('EXPENSES')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                reconcileTab === 'EXPENSES'
                  ? 'bg-[#174A3A] text-white'
                  : 'text-[#606B65] hover:text-[#202722]'
              }`}
            >
              Khoản chi giải ngân ({aggregation?.expenseCount ?? 0})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {reconcileTab === 'DONATIONS' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7E2] bg-white text-[#606B65] font-medium">
                  <th className="py-3 px-4">Mã biên nhận</th>
                  <th className="py-3 px-4">Chiến dịch</th>
                  <th className="py-3 px-4">Nhà hảo tâm</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E2]">
                {(aggregation?.donations || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#606B65]">
                      Không có khoản quyên góp đã xác nhận nào trong kỳ báo cáo này.
                    </td>
                  </tr>
                ) : (
                  (aggregation?.donations || []).map((d) => (
                    <tr key={d.donationId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#174A3A]">
                        {d.donationId}
                        <span className="block text-[11px] text-[#606B65] font-normal">{d.transactionId}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#202722]">{d.campaignName}</span>
                        <span className="block text-[11px] text-[#606B65]">{d.campaignId}</span>
                      </td>
                      <td className="py-3 px-4 text-[#202722]">{d.donorName}</td>
                      <td className="py-3 px-4 text-[#606B65] whitespace-nowrap tabular-nums">
                        {formatDateTime(d.donatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#1E6F4E] tabular-nums whitespace-nowrap">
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
                <tr className="border-b border-[#E5E7E2] bg-white text-[#606B65] font-medium">
                  <th className="py-3 px-4">Mã chứng từ chi</th>
                  <th className="py-3 px-4">Chiến dịch</th>
                  <th className="py-3 px-4">Mục đích chi</th>
                  <th className="py-3 px-4">Người hạch toán &amp; Thời gian</th>
                  <th className="py-3 px-4 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7E2]">
                {(aggregation?.expenses || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#606B65]">
                      Không có khoản chi nào được ghi nhận trong kỳ báo cáo này.
                    </td>
                  </tr>
                ) : (
                  (aggregation?.expenses || []).map((e) => (
                    <tr key={e.expenseId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#202722]">{e.expenseId}</td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#202722]">{e.campaignName}</span>
                        <span className="block text-[11px] text-[#606B65]">{e.campaignId}</span>
                      </td>
                      <td className="py-3 px-4 text-[#202722] max-w-xs">{e.purpose}</td>
                      <td className="py-3 px-4 text-[#606B65] whitespace-nowrap">
                        {e.recordedByName || e.recordedBy}
                        <span className="block text-[11px] tabular-nums">
                          {formatDateTime(e.recordedAt)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#C65D32] tabular-nums whitespace-nowrap">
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

      {/* Saved Reports History */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7E2] bg-[#FAF9F6]">
          <h2 className="font-editorial text-base font-semibold text-[#202722]">
            Lịch sử báo cáo tài chính đã lưu ({reports.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7E2] text-xs font-medium text-[#606B65] bg-white">
                <th className="py-3 px-4">Mã báo cáo</th>
                <th className="py-3 px-4">Phạm vi &amp; Kỳ</th>
                <th className="py-3 px-4 text-right">Tổng thu</th>
                <th className="py-3 px-4 text-right">Tổng chi</th>
                <th className="py-3 px-4 text-right">Số dư</th>
                <th className="py-3 px-4">Người lập</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2]">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#606B65]">
                    Chưa có báo cáo tài chính nào được lưu. Chọn phạm vi và nhấn &ldquo;Lập báo cáo&rdquo; để tạo mới.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.reportId} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-[#174A3A]">{r.reportId}</td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-[#202722]">{r.campaignScope}</p>
                      <p className="text-xs text-[#606B65] tabular-nums mt-0.5">
                        {formatDate(r.fromDate)} – {formatDate(r.toDate)}
                        {useRealApi ? ` · ${r.donationCount} thu / ${r.expenseCount} chi` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold text-[#1E6F4E] tabular-nums whitespace-nowrap">
                      {formatVND(r.totalIncome)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold text-[#C65D32] tabular-nums whitespace-nowrap">
                      {formatVND(r.totalExpense)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold text-[#202722] tabular-nums whitespace-nowrap">
                      {formatVND(r.balanceDifference)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#606B65]">
                      <span className="text-[#202722]">{r.createdByName || r.createdBy}</span>
                      <span className="block text-[11px] tabular-nums">{formatDateTime(r.createdAt)}</span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenReportDetail(r)}
                        disabled={loadingDetailId === r.reportId}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] transition-colors cursor-pointer"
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
                        onClick={() => void handleExportSavedReportCsv(r)}
                        disabled={exportingId === r.reportId}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#C9DDD4] bg-[#EDF4F1] hover:bg-[#DCEAE4] text-xs font-medium text-[#174A3A] transition-colors cursor-pointer"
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

      {/* Confirm Generate Report Modal */}
      {confirmOpen && aggregation && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-report-title"
        >
          <div className="bg-white rounded-xl max-w-lg w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#174A3A]" />
                <h2 id="confirm-report-title" className="font-editorial text-lg font-semibold text-[#202722]">
                  Xác nhận lưu báo cáo tài chính
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={savingReport}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs text-[#202722]">
              <div className="space-y-1.5 bg-[#FAF9F6] border border-[#E5E7E2] rounded-lg p-4">
                <p>
                  <span className="text-[#606B65]">Phạm vi:</span>{' '}
                  <strong className="text-[#202722]">{aggregation.campaignScope}</strong>
                </p>
                <p>
                  <span className="text-[#606B65]">Kỳ báo cáo:</span>{' '}
                  <strong className="text-[#202722] tabular-nums">
                    {fromDate} đến {toDate}
                  </strong>
                </p>
                <p>
                  <span className="text-[#606B65]">Số giao dịch đối soát:</span>{' '}
                  <strong className="text-[#202722] tabular-nums">
                    {aggregation.donationCount} khoản thu · {aggregation.expenseCount} khoản chi
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-3 divide-x divide-[#E5E7E2] rounded-lg border border-[#E5E7E2] text-center bg-white">
                <div className="p-3">
                  <p className="text-[11px] text-[#606B65]">Tổng thu</p>
                  <p className="text-xs font-semibold text-[#1E6F4E] tabular-nums mt-1">
                    {formatVND(aggregation.totalIncome)}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-[11px] text-[#606B65]">Tổng chi</p>
                  <p className="text-xs font-semibold text-[#C65D32] tabular-nums mt-1">
                    {formatVND(aggregation.totalExpense)}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-[11px] text-[#606B65]">Chênh lệch</p>
                  <p className="text-xs font-semibold text-[#202722] tabular-nums mt-1">
                    {formatVND(aggregation.balanceDifference)}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#606B65] leading-relaxed">
                Hệ thống sẽ lưu cố định báo cáo kèm danh sách chứng từ thu và chi liên quan để phục vụ kiểm toán và tra cứu đối chiếu sau này.
              </p>
            </div>
            <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={savingReport}
                className="px-4 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#F3F2EC] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmGenerateReport()}
                disabled={savingReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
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

      {/* Report Detail Modal */}
      {detailModal && (
        <div
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
        >
          <div className="bg-white rounded-xl max-w-3xl w-full shadow-lg border border-[#E5E7E2] overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Chi tiết báo cáo tài chính</p>
                <h2 id="report-detail-title" className="font-editorial text-lg font-semibold text-[#202722]">
                  {detailModal.reportId} · {detailModal.campaignScope}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7E2] rounded-lg border border-[#E5E7E2] bg-[#FAF9F6] text-xs">
                <div className="p-4">
                  <p className="text-[#606B65]">Tổng thu</p>
                  <p className="font-editorial text-lg font-semibold text-[#1E6F4E] tabular-nums mt-0.5">
                    {formatVND(detailModal.totalIncome)}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[#606B65]">Tổng chi</p>
                  <p className="font-editorial text-lg font-semibold text-[#C65D32] tabular-nums mt-0.5">
                    {formatVND(detailModal.totalExpense)}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[#606B65]">Chênh lệch</p>
                  <p className="font-editorial text-lg font-semibold text-[#202722] tabular-nums mt-0.5">
                    {formatVND(detailModal.balanceDifference)}
                  </p>
                </div>
              </div>

              <div className="text-xs text-[#606B65] flex flex-wrap gap-4 tabular-nums">
                <span>
                  Kỳ: <strong className="text-[#202722]">{formatDate(detailModal.fromDate)}</strong> đến{' '}
                  <strong className="text-[#202722]">{formatDate(detailModal.toDate)}</strong>
                </span>
                <span>
                  Người lập: <strong className="text-[#202722]">{detailModal.createdByName || detailModal.createdBy}</strong>
                </span>
                <span>
                  Thời gian lập: <strong className="text-[#202722]">{formatDateTime(detailModal.createdAt)}</strong>
                </span>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#202722] mb-2">
                  Khoản quyên góp liên kết ({detailModal.donations.length})
                </h3>
                {detailModal.donations.length === 0 ? (
                  <p className="text-xs text-[#606B65]">Không có khoản quyên góp liên kết.</p>
                ) : (
                  <div className="divide-y divide-[#E5E7E2] rounded-lg border border-[#E5E7E2] overflow-hidden">
                    {detailModal.donations.map((d) => (
                      <div
                        key={d.donationId}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white text-xs"
                      >
                        <div>
                          <span className="font-mono font-medium text-[#174A3A]">{d.donationId}</span>{' '}
                          — <span className="font-medium text-[#202722]">{d.donorName}</span>
                          <span className="block text-[11px] text-[#606B65] tabular-nums">
                            {d.campaignName} · {formatDateTime(d.donatedAt)}
                          </span>
                        </div>
                        <span className="font-semibold text-[#1E6F4E] tabular-nums shrink-0">
                          +{formatVND(d.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#202722] mb-2">
                  Khoản chi liên kết ({detailModal.expenses.length})
                </h3>
                {detailModal.expenses.length === 0 ? (
                  <p className="text-xs text-[#606B65]">Không có khoản chi liên kết.</p>
                ) : (
                  <div className="divide-y divide-[#E5E7E2] rounded-lg border border-[#E5E7E2] overflow-hidden">
                    {detailModal.expenses.map((e) => (
                      <div
                        key={e.expenseId}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white text-xs"
                      >
                        <div>
                          <span className="font-mono font-medium text-[#202722]">{e.expenseId}</span>{' '}
                          — <span className="font-medium text-[#202722]">{e.purpose}</span>
                          <span className="block text-[11px] text-[#606B65] tabular-nums">
                            {e.campaignName} · {e.recordedByName || e.recordedBy} · {formatDateTime(e.recordedAt)}
                          </span>
                        </div>
                        <span className="font-semibold text-[#C65D32] tabular-nums shrink-0">
                          -{formatVND(e.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleExportSavedReportCsv(detailModal)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải file CSV
              </button>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="px-4 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#F3F2EC] cursor-pointer"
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
