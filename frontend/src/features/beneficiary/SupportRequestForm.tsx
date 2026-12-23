import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LifeBuoy, Paperclip, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Campaign } from '../../types/domain';
import { formatVND } from '../../utils/format';
import {
  extractSupportApiError,
  hasRealSupportJwt,
  isSupportBackendUnreachable,
  supportApi,
} from '../../api/support.api';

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

export const SupportRequestForm: React.FC = () => {
  const { campaigns: demoCampaigns, submitSupportRequest, pushToast } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [apiCampaigns, setApiCampaigns] = useState<Campaign[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const demoOpenCampaigns = demoCampaigns.filter((c) => c.status === 'OPEN' && c.acceptingSupportRequests);
  const openCampaigns = usingRealApi && apiCampaigns ? apiCampaigns : demoOpenCampaigns;

  const [campaignId, setCampaignId] = useState(
    searchParams.get('campaignId') || demoOpenCampaigns[0]?.campaignId || ''
  );
  const [requestedAmount, setRequestedAmount] = useState<number>(5000000);
  const [circumstanceDetail, setCircumstanceDetail] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [evidenceDocumentUrl, setEvidenceDocumentUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!hasRealSupportJwt()) return;
    void (async () => {
      try {
        const res = await supportApi.listOpenCampaigns();
        if (!active || !res.success || !Array.isArray(res.data)) return;
        setApiCampaigns(res.data);
        setUsingRealApi(true);
        const paramId = searchParams.get('campaignId');
        if (paramId && res.data.some((c) => c.campaignId === paramId)) {
          setCampaignId(paramId);
        } else if (res.data.length > 0 && !res.data.some((c) => c.campaignId === campaignId)) {
          setCampaignId(res.data[0].campaignId);
        }
      } catch (err) {
        if (!isSupportBackendUnreachable(err) && active) {
          setError(extractSupportApiError(err));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!campaignId) {
      setError('Vui lòng chọn chiến dịch nhận hỗ trợ.');
      return;
    }
    if (!Number.isFinite(requestedAmount) || requestedAmount < 10000) {
      setError('Mức hỗ trợ đề nghị tối thiểu là 10.000 đ.');
      return;
    }
    if (!circumstanceDetail.trim()) {
      setError('Vui lòng trình bày chi tiết hoàn cảnh khó khăn.');
      return;
    }
    if (!selectedFile && !evidenceDocumentUrl.trim()) {
      setError('Vui lòng chọn tệp minh chứng (JPG, PNG, WEBP hoặc PDF, tối đa 5 MB).');
      return;
    }
    if (selectedFile) {
      const fileErr = validateEvidenceClient(selectedFile.name);
      if (fileErr) {
        setError(fileErr);
        return;
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        setError('Dung lượng tệp minh chứng vượt quá giới hạn tối đa 5 MB.');
        return;
      }
    } else {
      const evidenceErr = validateEvidenceClient(evidenceDocumentUrl);
      if (evidenceErr) {
        setError(evidenceErr);
        return;
      }
    }

    if (hasRealSupportJwt()) {
      setSubmitting(true);
      try {
        let finalEvidenceUrl = evidenceDocumentUrl.trim();
        if (selectedFile) {
          const uploadRes = await supportApi.uploadEvidence(selectedFile);
          if (!uploadRes.success || !uploadRes.data?.evidenceDocumentUrl) {
            setError(uploadRes.message || 'Tải tệp minh chứng thất bại.');
            setSubmitting(false);
            return;
          }
          finalEvidenceUrl = uploadRes.data.evidenceDocumentUrl;
        }
        const res = await supportApi.submitRequest({
          campaignId,
          requestedAmount,
          circumstanceDetail: circumstanceDetail.trim(),
          evidenceDocumentUrl: finalEvidenceUrl,
        });
        if (res.success) {
          pushToast({
            type: 'success',
            title: 'Đã gửi hồ sơ đề nghị hỗ trợ',
            description: res.data?.requestId ? `Mã hồ sơ: ${res.data.requestId}` : undefined,
          });
          navigate('/beneficiary/requests');
          return;
        }
      } catch (err) {
        if (!isSupportBackendUnreachable(err)) {
          setError(extractSupportApiError(err, 'Gửi hồ sơ đề nghị hỗ trợ thất bại.'));
          setSubmitting(false);
          return;
        }
      } finally {
        setSubmitting(false);
      }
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
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
          Gửi hồ sơ đề nghị hỗ trợ
        </h1>
        <p className="text-sm sm:text-base text-[#606B65] mt-1.5 leading-relaxed">
          Mọi thông tin cá nhân và giấy tờ minh chứng của bạn được bảo mật và chỉ sử dụng cho mục đích thẩm định hỗ trợ.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-sm text-[#A62C2B] flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#E5E7E2] p-6 space-y-5">
        <div>
          <label htmlFor="sr-camp" className="block text-sm font-medium text-[#202722] mb-1.5">
            Chiến dịch tiếp nhận hỗ trợ <span className="text-[#A62C2B]">*</span>
          </label>
          <select
            id="sr-camp"
            required
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
          >
            {openCampaigns.length === 0 ? (
              <option value="">Hiện không có chiến dịch nào đang mở tiếp nhận hồ sơ</option>
            ) : (
              openCampaigns.map((c) => (
                <option key={c.campaignId} value={c.campaignId}>
                  {c.campaignName} ({c.targetBeneficiaryGroup})
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label htmlFor="sr-amount" className="block text-sm font-medium text-[#202722] mb-1.5">
            Mức hỗ trợ đề nghị (VND) <span className="text-[#A62C2B]">*</span>
          </label>
          <input
            id="sr-amount"
            type="number"
            min={10000}
            step={10000}
            required
            value={requestedAmount}
            onChange={(e) => setRequestedAmount(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-base font-semibold text-[#202722] tabular-nums focus:outline-none focus:border-[#174A3A]"
          />
          <p className="text-xs text-[#606B65] mt-1 tabular-nums">
            Giá trị tương đương: <strong className="text-[#174A3A]">{formatVND(requestedAmount)}</strong>
          </p>
        </div>

        <div>
          <label htmlFor="sr-detail" className="block text-sm font-medium text-[#202722] mb-1.5">
            Trình bày hoàn cảnh hiện tại <span className="text-[#A62C2B]">*</span>
          </label>
          <textarea
            id="sr-detail"
            rows={4}
            required
            value={circumstanceDetail}
            onChange={(e) => setCircumstanceDetail(e.target.value)}
            placeholder="Mô tả hoàn cảnh gia đình, khó khăn đang gặp phải và nhu cầu sử dụng khoản hỗ trợ..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
          />
        </div>

        <div>
          <label htmlFor="sr-doc" className="block text-sm font-medium text-[#202722] mb-1.5">
            Tài liệu minh chứng <span className="text-[#A62C2B]">*</span>
          </label>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="sr-doc"
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-dashed border-[#CBD2CB] bg-[#FAF9F6] hover:border-[#174A3A] text-sm text-[#202722] cursor-pointer transition-colors"
            >
              <Paperclip className="w-4 h-4 text-[#174A3A] shrink-0" />
              <span className="truncate">
                {selectedFile
                  ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                  : 'Chọn tệp minh chứng từ máy tính (JPG, PNG, WEBP, PDF)...'}
              </span>
            </label>
            <input
              id="sr-doc"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              required={!evidenceDocumentUrl}
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setSelectedFile(f);
                if (f) setEvidenceDocumentUrl(f.name);
              }}
              className="sr-only"
            />
          </div>
          <p className="text-xs text-[#606B65] mt-1.5">
            Giấy xác nhận địa phương, bệnh án hoặc ảnh hiện trường. Hỗ trợ định dạng JPG, PNG, WEBP, PDF (tối đa 5 MB).
          </p>
        </div>

        <div className="pt-2 border-t border-[#E5E7E2] flex items-start gap-2.5 text-xs text-[#606B65] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#174A3A] shrink-0 mt-0.5" />
          <span>
            Ban thẩm định sẽ xem xét hồ sơ trong thời gian sớm nhất và thông báo kết quả trực tiếp tại mục Hồ sơ đã gửi.
          </span>
        </div>

        <button
          type="submit"
          disabled={submitting || !campaignId}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LifeBuoy className="w-4 h-4" />}
          Nộp hồ sơ đề nghị hỗ trợ
        </button>
      </form>
    </div>
  );
};
