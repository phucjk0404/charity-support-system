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
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import {
  extractApiErrorMessage,
  hasRealBackendJwt,
  OpenVolunteerCampaignDTO,
  volunteerApi,
} from '../../api/volunteer.api';
import { formatDate } from '../../utils/format';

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
        // Keep current fields if volunteer profile does not exist yet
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
        title: 'Đã gửi đơn đăng ký tình nguyện',
        description: 'Hồ sơ của bạn đang chờ ban điều phối xét duyệt.',
      });
      navigate('/volunteer/registered');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Đăng ký không thành công.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#202722]">
          Đăng ký tham gia tình nguyện
        </h1>
        <p className="text-sm sm:text-base text-[#606B65] mt-1.5">
          Chọn một chương trình đang tuyển cộng tác viên và chia sẻ kỹ năng, thời gian bạn có thể đồng hành.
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

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E7E2] p-12 flex items-center justify-center gap-2 text-sm text-[#606B65]">
          <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
          Đang tải danh sách chiến dịch mở tuyển...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#E5E7E2] p-6 space-y-6">
          <div>
            <p className="text-sm font-medium text-[#202722] mb-2.5">
              Chiến dịch đang mở tuyển ({openList.length}) <span className="text-[#A62C2B]">*</span>
            </p>
            {openList.length === 0 ? (
              <p className="text-sm text-[#606B65] p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2]">
                Hiện không có chiến dịch nào còn chỗ tiếp nhận tình nguyện viên.
              </p>
            ) : (
              <div className="space-y-2.5">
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
                      className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#174A3A] bg-[#EDF4F1]'
                          : 'border-[#E5E7E2] hover:border-[#C9DDD4] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-[#606B65] font-medium">{c.category}</span>
                            {c.alreadyRegistered && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-[#1E6F4E] border border-[#CBE3D6] text-[11px] font-medium">
                                <CheckCircle2 className="w-3 h-3" /> Đã đăng ký
                              </span>
                            )}
                          </div>
                          <p className="text-sm sm:text-base font-semibold text-[#202722] mt-1">{c.campaignName}</p>
                        </div>
                        <span className="text-xs font-semibold text-[#174A3A] tabular-nums shrink-0">
                          Còn {c.remainingSlots} vị trí
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#606B65]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#174A3A]" />
                          {c.location}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-[#174A3A]" />
                          {formatDate(c.startDate)} – {formatDate(c.endDate)}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-[#174A3A]" />
                          {c.approvedVolunteers}/{c.maxVolunteers} tình nguyện viên ({pct}%)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E7E2]">
            <div>
              <label htmlFor="vr-skills" className="block text-sm font-medium text-[#202722] mb-1.5">
                Kỹ năng hỗ trợ <span className="text-[#A62C2B]">*</span>
              </label>
              <input
                id="vr-skills"
                type="text"
                required
                value={skills}
                onBlur={() => setTouched((t) => ({ ...t, skills: true }))}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="VD: Sơ cứu y tế, Hậu cần, Truyền thông"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white text-[#202722] focus:outline-none ${
                  skillsInvalid
                    ? 'border-[#A62C2B] focus:border-[#A62C2B]'
                    : 'border-[#E5E7E2] focus:border-[#174A3A]'
                }`}
              />
              {skillsInvalid && <p className="text-xs text-[#A62C2B] mt-1">Vui lòng nhập kỹ năng tham gia.</p>}
            </div>

            <div>
              <label htmlFor="vr-avail" className="block text-sm font-medium text-[#202722] mb-1.5">
                Thời gian có thể tham gia <span className="text-[#A62C2B]">*</span>
              </label>
              <input
                id="vr-avail"
                type="text"
                required
                value={availability}
                onBlur={() => setTouched((t) => ({ ...t, availability: true }))}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="VD: Thứ 7, Chủ nhật hằng tuần"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white text-[#202722] focus:outline-none ${
                  availabilityInvalid
                    ? 'border-[#A62C2B] focus:border-[#A62C2B]'
                    : 'border-[#E5E7E2] focus:border-[#174A3A]'
                }`}
              />
              {availabilityInvalid && (
                <p className="text-xs text-[#A62C2B] mt-1">Vui lòng nhập thời gian rảnh dự kiến.</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vr-note" className="block text-sm font-medium text-[#202722] mb-1.5">
              Ghi chú và kinh nghiệm bản thân <span className="text-[#606B65] font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              id="vr-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Chia sẻ ngắn gọn kinh nghiệm hoạt động cộng đồng hoặc mong muốn đóng góp của bạn..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || openList.length === 0 || Boolean(selectedCamp?.alreadyRegistered)}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:bg-[#C7CEC9] disabled:cursor-not-allowed text-white font-medium text-sm transition-colors cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <HandHelping className="w-4 h-4" />}
            <span>
              {selectedCamp?.alreadyRegistered
                ? 'Bạn đã gửi đơn đăng ký cho chiến dịch này'
                : submitting
                  ? 'Đang gửi đơn đăng ký...'
                  : 'Gửi đơn đăng ký tham gia'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
};
