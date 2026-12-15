import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LifeBuoy, Paperclip, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatVND } from '../../utils/format';

const ALLOWED_EVIDENCE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf']);

function validateEvidenceClient(urlOrName: string): string | null {
  const trimmed = urlOrName.trim();
  if (!trimmed) return 'Vui lòng cung cấp tài liệu minh chứng hợp lệ.';
  if (trimmed.includes('..') || trimmed.includes('\\')) {
    return 'Đường dẫn tệp minh chứng không hợp lệ hoặc không an toàn.';
  }
  const cleanPath = trimmed.split(/[?#]/)[0];
  const lastDot = cleanPath.lastIndexOf('.');
  if (lastDot < 0 || lastDot === cleanPath.length - 1) {
    return 'Tệp minh chứng phải có phần mở rộng hợp lệ (JPG, JPEG, PNG, WEBP hoặc PDF).';
  }
  const ext = cleanPath.slice(lastDot + 1).toLowerCase();
  if (!ALLOWED_EVIDENCE_EXTENSIONS.has(ext)) {
    return `Định dạng .${ext} không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP) hoặc PDF (tối đa 5 MB).`;
  }
  return null;
}

/** SupportRequestForm — Presentation Form (UC 2.10: Đăng ký nhận hỗ trợ) */
export const SupportRequestForm: React.FC = () => {
  const { campaigns, submitSupportRequest } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const openCampaigns = campaigns.filter((c) => c.status === 'OPEN' && c.acceptingSupportRequests);
  const [campaignId, setCampaignId] = useState(
    searchParams.get('campaignId') || openCampaigns[0]?.campaignId || ''
  );
  const [requestedAmount, setRequestedAmount] = useState<number>(5000000);
  const [circumstanceDetail, setCircumstanceDetail] = useState('');
  const [evidenceDocumentUrl, setEvidenceDocumentUrl] = useState('giay-xac-nhan-ho-ngheo-2026.pdf');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!Number.isFinite(requestedAmount) || requestedAmount < 10000) {
      setError('Mức hỗ trợ đề nghị tối thiểu là 10.000 đ.');
      return;
    }
    const evidenceErr = validateEvidenceClient(evidenceDocumentUrl);
    if (evidenceErr) {
      setError(evidenceErr);
      return;
    }
    const res = submitSupportRequest({
      campaignId,
      requestedAmount,
      circumstanceDetail: circumstanceDetail.trim(),
      evidenceDocumentUrl: evidenceDocumentUrl.trim(),
    });
    if (!res.ok) {
      setError(res.error || 'Gửi hồ sơ thất bại.');
      return;
    }
    navigate('/beneficiary/requests');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          SupportRequestForm — UC 2.10
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Lập hồ sơ đăng ký nhận hỗ trợ</h1>
        <p className="text-sm text-slate-600 mt-1">
          Vui lòng cung cấp chi tiết hoàn cảnh, mức hỗ trợ đề nghị và tài liệu minh chứng để Quản trị viên thẩm định.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div>
          <label htmlFor="sr-camp" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Chọn chiến dịch nhận hỗ trợ *
          </label>
          <select
            id="sr-camp"
            required
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
          >
            {openCampaigns.map((c) => (
              <option key={c.campaignId} value={c.campaignId}>
                {c.campaignName} ({c.targetBeneficiaryGroup})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sr-amount" className="block text-sm font-semibold text-slate-700 mb-1">
            Mức hỗ trợ đề nghị (VND) *
          </label>
          <input
            id="sr-amount"
            type="number"
            min={10000}
            step={10000}
            required
            value={requestedAmount}
            onChange={(e) => setRequestedAmount(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base font-bold text-primary-900 tabular-nums"
          />
          <p className="text-xs text-slate-500 mt-1 tabular-nums">Số tiền hiển thị: {formatVND(requestedAmount)}</p>
        </div>

        <div>
          <label htmlFor="sr-detail" className="block text-sm font-semibold text-slate-700 mb-1">
            Chi tiết hoàn cảnh khó khăn *
          </label>
          <textarea
            id="sr-detail"
            rows={4}
            required
            value={circumstanceDetail}
            onChange={(e) => setCircumstanceDetail(e.target.value)}
            placeholder="Trình bày cụ thể hoàn cảnh gia đình, khó khăn gặp phải và mục đích sử dụng khoản hỗ trợ..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label htmlFor="sr-doc" className="block text-sm font-semibold text-slate-700 mb-1">
            Tài liệu minh chứng (giấy xác nhận địa phương / bệnh án / ảnh hiện trường)
          </label>
          <div className="relative">
            <Paperclip className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="sr-doc"
              type="text"
              required
              value={evidenceDocumentUrl}
              onChange={(e) => setEvidenceDocumentUrl(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Định dạng hợp lệ: JPG, JPEG, PNG, WEBP hoặc PDF (dung lượng tối đa 5 MB).
          </p>
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-colors cursor-pointer"
        >
          <LifeBuoy className="w-4 h-4" />
          Nộp hồ sơ đề nghị hỗ trợ
        </button>
      </form>
    </div>
  );
};
