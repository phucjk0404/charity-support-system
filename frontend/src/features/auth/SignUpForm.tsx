import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle, Heart, HandHelping, LifeBuoy, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError, isAuthBackendUnreachable } from '../../api/auth.api';

/** SignUpForm — Presentation Form (UC 2.2: Đăng ký tài khoản) */
export const SignUpForm: React.FC = () => {
  const { signUp, pushToast } = useAppStore();
  const navigate = useNavigate();

  const [role, setRole] = useState<'DONOR' | 'VOLUNTEER' | 'BENEFICIARY'>('DONOR');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // Extended fields
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState('');
  const [address, setAddress] = useState('');
  const [circumstanceSummary, setCircumstanceSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUsername = username.trim();
    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phoneNumber.trim();

    if (!cleanUsername || !cleanFullName || !cleanEmail) {
      setError('Vui lòng nhập đầy đủ họ tên, tên đăng nhập và địa chỉ email.');
      return;
    }
    if (cleanPhone && !/^[0-9+\-\s]{9,15}$/.test(cleanPhone)) {
      setError('Số điện thoại không đúng định dạng (9–15 chữ số).');
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError('Mật khẩu phải tối thiểu 8 ký tự và bao gồm cả chữ và số.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.signUp({
        username: cleanUsername,
        password,
        confirmPassword,
        fullName: cleanFullName,
        email: cleanEmail,
        phoneNumber: cleanPhone || undefined,
        role,
        skills: role === 'VOLUNTEER' ? skills.trim() || undefined : undefined,
        availability: role === 'VOLUNTEER' ? availability.trim() || undefined : undefined,
        address: role === 'BENEFICIARY' ? address.trim() || undefined : undefined,
        circumstanceSummary: role === 'BENEFICIARY' ? circumstanceSummary.trim() || undefined : undefined,
      });

      pushToast({
        type: 'success',
        title: 'Đăng ký tài khoản thành công!',
        description: `Tài khoản ${res.data?.username || cleanUsername} đã được tạo. Vui lòng đăng nhập.`,
      });
      navigate('/auth/signin', {
        state: {
          registeredUsername: res.data?.username || cleanUsername,
          notice: 'Đăng ký tài khoản thành công! Vui lòng đăng nhập bằng mật khẩu vừa tạo.',
        },
      });
    } catch (err) {
      if (isAuthBackendUnreachable(err)) {
        const res = signUp({
          username: cleanUsername,
          fullName: cleanFullName,
          email: cleanEmail,
          phoneNumber: cleanPhone,
          role,
          skills: role === 'VOLUNTEER' ? skills : undefined,
          availability: role === 'VOLUNTEER' ? availability : undefined,
          address: role === 'BENEFICIARY' ? address : undefined,
          circumstanceSummary: role === 'BENEFICIARY' ? circumstanceSummary : undefined,
        });
        if (!res.ok) {
          setError(res.error || 'Đăng ký thất bại.');
          return;
        }
        navigate('/campaigns');
        return;
      }
      setError(extractAuthApiError(err, 'Đăng ký tài khoản thất bại. Vui lòng kiểm tra lại thông tin.'));
    } finally {
      setSubmitting(false);
    }
  };

  const roleCards = [
    {
      id: 'DONOR' as const,
      title: 'Nhà hảo tâm',
      desc: 'Quyên góp trực tuyến và theo dõi minh bạch quỹ',
      icon: <Heart className="w-5 h-5" />,
    },
    {
      id: 'VOLUNTEER' as const,
      title: 'Tình nguyện viên',
      desc: 'Đăng ký tham gia trực tiếp các chiến dịch cộng đồng',
      icon: <HandHelping className="w-5 h-5" />,
    },
    {
      id: 'BENEFICIARY' as const,
      title: 'Người thụ hưởng',
      desc: 'Gửi hồ sơ đề nghị hỗ trợ từ các chiến dịch đang mở',
      icon: <LifeBuoy className="w-5 h-5" />,
    },
  ];

  return (
    <div className="max-w-2xl mx-auto my-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-2">
            <UserPlus className="w-3.5 h-3.5" />
            SignUpForm — UC 2.2
          </div>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Tạo tài khoản mới</h1>
          <p className="text-sm text-slate-600 mt-1">
            Chọn vai trò phù hợp để đồng hành cùng các chiến dịch thiện nguyện minh bạch.
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-2">Vai trò đăng ký</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {roleCards.map((c) => {
                const selected = role === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setRole(c.id)}
                    className={`text-left p-3.5 rounded-xl border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'border-primary-600 bg-primary-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className={`mb-2 ${selected ? 'text-primary-700' : 'text-slate-500'}`}>{c.icon}</div>
                    <p className="text-sm font-heading font-semibold text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">{c.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="su-fullname" className="block text-sm font-medium text-slate-700 mb-1">
                Họ và tên *
              </label>
              <input
                id="su-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn An"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
            <div>
              <label htmlFor="su-username" className="block text-sm font-medium text-slate-700 mb-1">
                Tên đăng nhập *
              </label>
              <input
                id="su-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nguyenvanan"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
            <div>
              <label htmlFor="su-email" className="block text-sm font-medium text-slate-700 mb-1">
                Địa chỉ Email *
              </label>
              <input
                id="su-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
            <div>
              <label htmlFor="su-phone" className="block text-sm font-medium text-slate-700 mb-1">
                Số điện thoại *
              </label>
              <input
                id="su-phone"
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0912345678"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
            <div>
              <label htmlFor="su-pw" className="block text-sm font-medium text-slate-700 mb-1">
                Mật khẩu * (tối thiểu 8 ký tự, chữ + số)
              </label>
              <input
                id="su-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
            <div>
              <label htmlFor="su-cpw" className="block text-sm font-medium text-slate-700 mb-1">
                Xác nhận mật khẩu *
              </label>
              <input
                id="su-cpw"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
          </div>

          {role === 'VOLUNTEER' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-primary-800 uppercase tracking-wide">
                Thông tin mở rộng Tình nguyện viên (bảng Volunteer)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-skills" className="block text-xs font-medium text-slate-700 mb-1">
                    Kỹ năng tham gia
                  </label>
                  <input
                    id="su-skills"
                    type="text"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="VD: Sơ cứu, lái xe, tổ chức sự kiện"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="su-avail" className="block text-xs font-medium text-slate-700 mb-1">
                    Lịch rảnh dự kiến
                  </label>
                  <input
                    id="su-avail"
                    type="text"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder="VD: Thứ 7, Chủ nhật"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {role === 'BENEFICIARY' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-primary-800 uppercase tracking-wide">
                Thông tin mở rộng Người thụ hưởng (bảng Beneficiary)
              </p>
              <div>
                <label htmlFor="su-addr" className="block text-xs font-medium text-slate-700 mb-1">
                  Địa chỉ cư trú
                </label>
                <input
                  id="su-addr"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Xã/Phường, Quận/Huyện, Tỉnh/Thành phố"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="su-circ" className="block text-xs font-medium text-slate-700 mb-1">
                  Tóm tắt hoàn cảnh khó khăn
                </label>
                <textarea
                  id="su-circ"
                  rows={2}
                  value={circumstanceSummary}
                  onChange={(e) => setCircumstanceSummary(e.target.value)}
                  placeholder="Mô tả ngắn gọn tình hình gia đình và nhu cầu hỗ trợ..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('/campaigns')}
              className="sm:w-1/3 py-2.5 px-4 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
            >
              Hủy đăng ký
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="sm:flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cta-500 hover:bg-cta-600 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <span>Hoàn tất đăng ký tài khoản</span>
              )}
            </button>
          </div>
        </form>

        <p className="text-center text-sm text-slate-600 mt-5">
          Đã có tài khoản?{' '}
          <Link to="/auth/signin" className="font-semibold text-primary-700 hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
};
