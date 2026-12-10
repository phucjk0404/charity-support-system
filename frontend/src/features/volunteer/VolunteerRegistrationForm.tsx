import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  HandHelping,
  Users,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Calendar,
  Loader2,
  Database,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  OpenVolunteerCampaignDTO,
  volunteerApi,
} from '../../api/volunteer.api';
import { formatDate } from '../../utils/format';

/** VolunteerRegistrationForm — Presentation Form (UC 2.7: Đăng ký tham gia chiến dịch) */
export const VolunteerRegistrationForm: React.FC = () => {
  const { campaigns, currentUser, volunteerRegistrations, registerVolunteer, pushToast } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const useRealApi = hasRealBackendJwt();
  const [openList, setOpenList] = useState<OpenVolunteerCampaignDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [campaignId, setCampaignId] = useState(searchParams.get('campaignId') || '');
  const [skills, setSkills] = useState(currentUser?.skills || 'Sơ cứu y tế, Điều phối hậu cần');
  const [availability, setAvailability] = useState(currentUser?.availability || 'Thứ 7, Chủ nhật');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<{ skills?: boolean; availability?: boolean }>({});

  // Tải danh sách chiến dịch mở tuyển (UC 2.7.1)
  useEffect(() => {
    if (!useRealApi) {
      const mapped: OpenVolunteerCampaignDTO[] = campaigns
        .filter((c) => c.status === 'OPEN' && c.acceptingVolunteers && c.approvedVolunteers < c.maxVolunteers)
        .map((c) => ({
          campaignId: c.campaignId,
          campaignName: c.campaignName,
          category: c.category,
          location: c.location,
          startDate: c.startDate,
          endDate: c.endDate,
          maxVolunteers: c.maxVolunteers,
          approvedVolunteers: c.approvedVolunteers,
          remainingSlots: Math.max(0, c.maxVolunteers - c.approvedVolunteers),
          alreadyRegistered: volunteerRegistrations.some(
            (r) =>
              r.campaignId === c.campaignId &&
              r.volunteerId === currentUser?.accountId &&
              r.reviewStatus !== 'REJECTED'
          ),
        }));
      setOpenList(mapped);
      if (!campaignId && mapped.length > 0) {
        setCampaignId(mapped[0].campaignId);
      }
      return;
    }

    let cancelled = false;
    setLoading(true);
    volunteerApi
      .loadOpenCampaigns()
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setOpenList(list);
        if (!campaignId && list.length > 0) {
          setCampaignId(list[0].campaignId);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err, 'Không thể tải danh sách chiến dịch mở tuyển.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [useRealApi, campaigns, volunteerRegistrations, currentUser?.accountId]);

  // Pre-fill hồ sơ Volunteer khi chọn chiến dịch (prepareRegistrationForm — UC 2.7.2)
  useEffect(() => {
    if (!useRealApi || !campaignId) return;
    let cancelled = false;
    volunteerApi
      .prepareRegistration(campaignId)
      .then((res) => {
        if (cancelled || !res.data) return;
        if (res.data.skills) setSkills(res.data.skills);
        if (res.data.availability) setAvailability(res.data.availability);
      })
      .catch(() => {
        // Giữ nguyên giá trị hiện có nếu chưa có hồ sơ Volunteer trước đó
      });
    return () => {
      cancelled = true;
    };
  }, [useRealApi, campaignId]);

  const selectedCamp = openList.find((c) => c.campaignId === campaignId);
  const skillsInvalid = touched.skills && !skills.trim();
  const availabilityInvalid = touched.availability && !availability.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ skills: true, availability: true });
    setError('');

    if (!campaignId) {
      setError('Vui lòng chọn chiến dịch tình nguyện.');
      return;
    }
    if (!skills.trim() || !availability.trim()) {
      setError('Vui lòng nhập đầy đủ kỹ năng và thời gian có thể tham gia.');
      return;
    }

    if (!useRealApi) {
      const res = registerVolunteer(campaignId, skills.trim(), availability.trim(), note.trim());
      if (!res.ok) {
        setError(res.error || 'Đăng ký không thành công.');
        return;
      }
      navigate('/volunteer/registered');
      return;
    }

    setSubmitting(true);
    try {
      await volunteerApi.submitRegistration({
        campaignId,
        skills: skills.trim(),
        availability: availability.trim(),
        note: note.trim() || undefined,
      });
      pushToast({
        type: 'success',
        title: 'Gửi đơn đăng ký tình nguyện thành công',
        description: 'Đơn của bạn đã được lưu vào CSDL ở trạng thái Chờ duyệt.',
      });
      navigate('/volunteer/registered');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Đăng ký không thành công.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            VolunteerRegistrationForm — UC 2.7
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Đăng ký tham gia chiến dịch tình nguyện
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn chiến dịch đang mở tuyển và cập nhật kỹ năng, lịch rảnh để Quản trị viên xét duyệt.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            useRealApi
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          {useRealApi ? 'Kết nối API thật' : 'Chế độ Demo UI'}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
          Đang tải danh sách chiến dịch mở tuyển...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          {/* Danh sách chiến dịch mở tuyển trực quan */}
          <div>
            <label htmlFor="vr-campaign" className="block text-sm font-semibold text-slate-700 mb-2">
              Chiến dịch đang mở tuyển tình nguyện viên ({openList.length}) *
            </label>
            {openList.length === 0 ? (
              <p className="text-sm text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                Hiện không có chiến dịch nào còn chỗ tiếp nhận tình nguyện viên.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {openList.map((c) => {
                  const selected = c.campaignId === campaignId;
                  const pct = c.maxVolunteers > 0 ? Math.round((c.approvedVolunteers / c.maxVolunteers) * 100) : 0;
                  return (
                    <button
                      key={c.campaignId}
                      type="button"
                      onClick={() => {
                        setCampaignId(c.campaignId);
                        setError('');
                      }}
                      className={`text-left p-4 rounded-xl border-2 transition-colors cursor-pointer ${
                        selected
                          ? 'border-primary-600 bg-primary-50/50'
                          : 'border-slate-200 hover:border-primary-300 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500">{c.campaignId}</span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                              {c.category}
                            </span>
                            {c.alreadyRegistered && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                <CheckCircle2 className="w-3 h-3" /> Đã đăng ký
                              </span>
                            )}
                          </div>
                          <p className="font-heading text-sm font-bold text-slate-900 mt-1">{c.campaignName}</p>
                        </div>
                        <span className="text-xs font-bold text-primary-800 tabular-nums shrink-0">
                          Còn {c.remainingSlots} chỗ
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-primary-600" />
                          {c.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-primary-600" />
                          {formatDate(c.startDate)} – {formatDate(c.endDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-primary-600" />
                          {c.approvedVolunteers}/{c.maxVolunteers} TNV ({pct}%)
                        </span>
                      </div>
                    </button>
                  );
                })}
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
                onBlur={() => setTouched((t) => ({ ...t, skills: true }))}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="VD: Sơ cứu y tế, Hậu cần, Truyền thông"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  skillsInvalid
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {skillsInvalid && <p className="text-xs text-red-600 mt-1">Vui lòng nhập kỹ năng tham gia.</p>}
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
                onBlur={() => setTouched((t) => ({ ...t, availability: true }))}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="VD: Thứ 7, Chủ nhật hằng tuần"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  availabilityInvalid
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-primary-600 focus:ring-primary-600/20'
                }`}
              />
              {availabilityInvalid && (
                <p className="text-xs text-red-600 mt-1">Vui lòng nhập thời gian rảnh dự kiến.</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vr-note" className="block text-sm font-medium text-slate-700 mb-1">
              Ghi chú &amp; kinh nghiệm bản thân
            </label>
            <textarea
              id="vr-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mô tả ngắn gọn mong muốn đóng góp hoặc kinh nghiệm thiện nguyện trước đây..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || openList.length === 0 || Boolean(selectedCamp?.alreadyRegistered)}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <HandHelping className="w-4 h-4" />}
            <span>
              {selectedCamp?.alreadyRegistered
                ? 'Bạn đã gửi đơn đăng ký cho chiến dịch này'
                : submitting
                  ? 'Đang gửi đơn đăng ký...'
                  : 'Gửi đơn đăng ký tham gia chiến dịch'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
};
