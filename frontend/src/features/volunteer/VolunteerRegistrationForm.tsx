import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HandHelping, Users, AlertCircle } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';

/** VolunteerRegistrationForm — Presentation Form (UC 2.7: Đăng ký tham gia chiến dịch) */
export const VolunteerRegistrationForm: React.FC = () => {
  const { campaigns, currentUser, registerVolunteer } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const openCampaigns = campaigns.filter((c) => c.status === 'OPEN' && c.acceptingVolunteers);
  const [campaignId, setCampaignId] = useState(
    searchParams.get('campaignId') || openCampaigns[0]?.campaignId || ''
  );
  const [skills, setSkills] = useState(currentUser?.skills || 'Sơ cứu y tế, Điều phối hậu cần');
  const [availability, setAvailability] = useState(currentUser?.availability || 'Thứ 7, Chủ nhật');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const selectedCamp = campaigns.find((c) => c.campaignId === campaignId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = registerVolunteer(campaignId, skills, availability, note);
    if (!res.ok) {
      setError(res.error || 'Đăng ký không thành công.');
      return;
    }
    navigate('/volunteer/registered');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          VolunteerRegistrationForm — UC 2.7
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Đăng ký tham gia chiến dịch tình nguyện</h1>
        <p className="text-sm text-slate-600 mt-1">
          Chọn chiến dịch đang tuyển tình nguyện viên và cung cấp kỹ năng, thời gian rảnh để Quản trị viên xét duyệt.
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
          <label htmlFor="vr-campaign" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Chiến dịch đang mở tuyển TNV *
          </label>
          <select
            id="vr-campaign"
            required
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-primary-600"
          >
            {openCampaigns.map((c) => (
              <option key={c.campaignId} value={c.campaignId}>
                {c.campaignName} — Còn {c.maxVolunteers - c.approvedVolunteers} chỗ
              </option>
            ))}
          </select>
          {selectedCamp && (
            <div className="mt-2 flex items-center gap-2 text-xs text-primary-800 bg-primary-50 px-3 py-2 rounded-lg">
              <Users className="w-4 h-4 text-primary-600" />
              <span className="tabular-nums">
                Chỉ tiêu hiện tại: <strong>{selectedCamp.approvedVolunteers}/{selectedCamp.maxVolunteers}</strong> tình nguyện viên đã được duyệt.
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="vr-skills" className="block text-sm font-medium text-slate-700 mb-1">
              Kỹ năng hỗ trợ *
            </label>
            <input
              id="vr-skills"
              type="text"
              required
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="vr-avail" className="block text-sm font-medium text-slate-700 mb-1">
              Thời gian có thể tham gia *
            </label>
            <input
              id="vr-avail"
              type="text"
              required
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="vr-note" className="block text-sm font-medium text-slate-700 mb-1">
            Ghi chú & kinh nghiệm bản thân
          </label>
          <textarea
            id="vr-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Mô tả ngắn gọn mong muốn đóng góp hoặc kinh nghiệm thiện nguyện trước đây..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-colors cursor-pointer"
        >
          <HandHelping className="w-4 h-4" />
          Gửi đơn đăng ký tham gia chiến dịch
        </button>
      </form>
    </div>
  );
};
