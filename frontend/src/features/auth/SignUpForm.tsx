import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Heart, HandHelping, LifeBuoy, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError, isAuthBackendUnreachable } from '../../api/auth.api';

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
        title: 'Tạo tài khoản thành công',
        description: `Chào mừng ${cleanFullName}. Vui lòng đăng nhập để bắt đầu.`,
      });
      navigate('/auth/signin', {
        state: {
          registeredUsername: res.data?.username || cleanUsername,
          notice: 'Đăng ký tài khoản thành công. Vui lòng đăng nhập bằng mật khẩu vừa tạo.',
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
      desc: 'Đóng góp và theo dõi sao kê từng chiến dịch',
      icon: <Heart className="w-4 h-4" />,
    },
    {
      id: 'VOLUNTEER' as const,
      title: 'Tình nguyện viên',
      desc: 'Tham gia trực tiếp các hoạt động tại địa phương',
      icon: <HandHelping className="w-4 h-4" />,
    },
    {
      id: 'BENEFICIARY' as const,
      title: 'Người thụ hưởng',
      desc: 'Nộp hồ sơ đề nghị hỗ trợ và theo dõi giải ngân',
      icon: <LifeBuoy className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-2xl mx-auto my-4">
      <div className="bg-white rounded-xl border border-[#E5E7E2] p-7 sm:p-9">
        <div className="mb-6">
          <h1 className="font-editorial text-2xl font-medium text-[#202722]">Tạo tài khoản mới</h1>
          <p className="text-sm text-[#606B65] mt-1">
            Chọn vai trò phù hợp để cùng tham gia các hoạt động hỗ trợ cộng đồng.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 p-3 rounded-lg bg-[#FDF1F1] border border-[#EFCAC9] text-xs text-[#8E2322] flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <span className="block text-sm font-medium text-[#202722] mb-2">Bạn muốn tham gia với vai trò</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {roleCards.map((c) => {
                const selected = role === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setRole(c.id)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#174A3A] bg-[#F1F6F4]'
                        : 'border-[#E5E7E2] hover:border-[#C5DAD1] bg-white'
                    }`}
                  >
                    <div className={`mb-2 ${selected ? 'text-[#174A3A]' : 'text-[#606B65]'}`}>{c.icon}</div>
                    <p className="text-sm font-medium text-[#202722]">{c.title}</p>
                    <p className="text-xs text-[#606B65] mt-0.5 leading-snug">{c.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="su-fullname" className="block text-sm font-medium text-[#202722] mb-1.5">
                Họ và tên *
              </label>
              <input
                id="su-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn An"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="su-username" className="block text-sm font-medium text-[#202722] mb-1.5">
                Tên đăng nhập *
              </label>
              <input
                id="su-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nguyenvanan"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="su-email" className="block text-sm font-medium text-[#202722] mb-1.5">
                Địa chỉ email *
              </label>
              <input
                id="su-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="su-phone" className="block text-sm font-medium text-[#202722] mb-1.5">
                Số điện thoại *
              </label>
              <input
                id="su-phone"
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0912345678"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm tabular-nums focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="su-pw" className="block text-sm font-medium text-[#202722] mb-1.5">
                Mật khẩu *
              </label>
              <input
                id="su-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="su-cpw" className="block text-sm font-medium text-[#202722] mb-1.5">
                Xác nhận mật khẩu *
              </label>
              <input
                id="su-cpw"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
          </div>

          {role === 'VOLUNTEER' && (
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] space-y-3">
              <p className="text-xs font-medium text-[#202722]">Thông tin hồ sơ tình nguyện viên</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-skills" className="block text-xs font-medium text-[#606B65] mb-1">
                    Kỹ năng tham gia
                  </label>
                  <input
                    id="su-skills"
                    type="text"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Sơ cứu, hậu cần, truyền thông..."
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="su-avail" className="block text-xs font-medium text-[#606B65] mb-1">
                    Thời gian có thể tham gia
                  </label>
                  <input
                    id="su-avail"
                    type="text"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder="Cuối tuần, buổi tối..."
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {role === 'BENEFICIARY' && (
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] space-y-3">
              <p className="text-xs font-medium text-[#202722]">Thông tin hồ sơ người thụ hưởng</p>
              <div>
                <label htmlFor="su-addr" className="block text-xs font-medium text-[#606B65] mb-1">
                  Địa chỉ cư trú
                </label>
                <input
                  id="su-addr"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Xã/Phường, Quận/Huyện, Tỉnh/Thành phố"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="su-circ" className="block text-xs font-medium text-[#606B65] mb-1">
                  Tóm tắt hoàn cảnh
                </label>
                <textarea
                  id="su-circ"
                  rows={2}
                  value={circumstanceSummary}
                  onChange={(e) => setCircumstanceSummary(e.target.value)}
                  placeholder="Chia sẻ ngắn gọn hoàn cảnh gia đình và nhu cầu cần hỗ trợ..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/campaigns')}
              className="sm:w-1/3 py-2.5 px-4 rounded-lg border border-[#E5E7E2] hover:bg-[#FAF9F6] text-[#202722] font-medium text-sm transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="sm:flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <span>Tạo tài khoản</span>
              )}
            </button>
          </div>
        </form>

        <p className="text-sm text-[#606B65] mt-6 pt-5 border-t border-[#E5E7E2]">
          Đã có tài khoản?{' '}
          <Link to="/auth/signin" className="font-medium text-[#174A3A] hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
