import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, User, KeyRound, ShieldAlert, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError, isAuthBackendUnreachable } from '../../api/auth.api';
import { Account, Role } from '../../types/domain';
import { HERO_COMMUNITY_IMAGE } from '../../utils/campaignMedia';

interface SignInLocationState {
  registeredUsername?: string;
  notice?: string;
}

function getDefaultRouteForRole(role?: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/campaigns';
    case 'ACCOUNTANT':
      return '/accountant/reports';
    case 'VOLUNTEER':
      return '/volunteer/registered';
    case 'BENEFICIARY':
      return '/beneficiary/requests';
    default:
      return '/campaigns';
  }
}

export const SignInForm: React.FC = () => {
  const { signIn, applyAuthenticatedSession } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const locState = (location.state as SignInLocationState | null) || null;

  const [username, setUsername] = useState(locState?.registeredUsername || '');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [requireOtp, setRequireOtp] = useState(false);
  const [otpAccountId, setOtpAccountId] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice] = useState(locState?.notice || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }
    if (requireOtp && !otp.trim()) {
      setError('Vui lòng nhập mã xác thực 6 chữ số.');
      return;
    }

    setSubmitting(true);

    try {
      const res =
        requireOtp && otpAccountId && otpChallengeToken
          ? await authApi.verifyOtp({
              accountId: otpAccountId,
              otpChallengeToken,
              otp: otp.trim(),
            })
          : await authApi.signIn({
              username: username.trim(),
              password,
              otp: requireOtp ? otp.trim() : undefined,
            });

      const data = res.data;
      if (data?.requireOtp) {
        setRequireOtp(true);
        setOtpAccountId(data.accountId || '');
        setOtpChallengeToken(data.otpChallengeToken || '');
        return;
      }

      if (data?.accessToken && data.accountId && data.username && data.role) {
        const account: Account = {
          accountId: data.accountId,
          username: data.username,
          role: data.role,
          status: 'ACTIVE',
          fullName: data.fullName || data.username,
          email: data.email || '',
          phoneNumber: data.phoneNumber || '',
          failedLoginAttempts: 0,
          version: 1,
        };
        applyAuthenticatedSession(account, data.accessToken);
        navigate(getDefaultRouteForRole(data.role));
        return;
      }

      setError(res.message || 'Đăng nhập thất bại.');
    } catch (err) {
      if (isAuthBackendUnreachable(err)) {
        const res = signIn(username, password, requireOtp ? otp : undefined);
        if (res.needOtp) {
          setRequireOtp(true);
          if (res.error) setError(res.error);
          return;
        }
        if (!res.ok) {
          setError(res.error || 'Đăng nhập thất bại.');
          return;
        }
        navigate('/campaigns');
        return;
      }
      setError(extractAuthApiError(err, 'Sai tên đăng nhập, mật khẩu hoặc mã xác thực.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto my-4 bg-white rounded-xl border border-[#E5E7E2] overflow-hidden grid grid-cols-1 md:grid-cols-12">
      {/* Left documentary photo panel */}
      <div className="hidden md:flex md:col-span-5 relative bg-[#174A3A] flex-col justify-between">
        <img
          src={HERO_COMMUNITY_IMAGE}
          alt="Hoạt động cộng đồng Kết Nối Yêu Thương"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative p-7 flex flex-col justify-between h-full text-white">
          <p className="text-xs font-medium tracking-wide text-white/85">Quỹ Kết Nối Yêu Thương</p>
          <div className="space-y-2.5">
            <h2 className="font-editorial text-2xl font-medium leading-snug text-white">
              Đồng hành minh bạch trên từng chặng đường sẻ chia.
            </h2>
            <p className="text-xs text-white/85 leading-relaxed">
              Đăng nhập để theo dõi chứng từ quyên góp, lịch hoạt động tình nguyện hoặc tiến độ thẩm định hồ sơ hỗ trợ của bạn.
            </p>
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="md:col-span-7 p-7 sm:p-9">
        <div className="mb-6">
          <h1 className="font-editorial text-2xl font-medium text-[#202722]">Đăng nhập</h1>
          <p className="text-sm text-[#606B65] mt-1">
            Sử dụng tài khoản thành viên của bạn để tiếp tục.
          </p>
        </div>

        {notice && !error && (
          <div
            role="status"
            className="mb-4 p-3 rounded-lg bg-[#EEF6F2] border border-[#CDE2D7] text-xs text-[#174A3A] flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-[#FDF1F1] border border-[#EFCAC9] text-xs text-[#8E2322] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signin-username" className="block text-sm font-medium text-[#202722] mb-1.5">
              Tên đăng nhập hoặc Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setRequireOtp(false);
                  setOtp('');
                  setOtpAccountId('');
                  setOtpChallengeToken('');
                }}
                placeholder="Nhập tên đăng nhập hoặc email"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm text-[#202722] focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="signin-password" className="block text-sm font-medium text-[#202722]">
                Mật khẩu
              </label>
              <Link to="/auth/forgot-password" className="text-xs font-medium text-[#174A3A] hover:underline">
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu của bạn"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm text-[#202722] focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
          </div>

          {requireOtp && (
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E7E2] space-y-2">
              <label htmlFor="signin-otp" className="block text-sm font-medium text-[#202722]">
                Mã xác thực 2 bước (6 chữ số)
              </label>
              <p className="text-xs text-[#606B65]">
                Nhập mã xác thực từ ứng dụng bảo mật để hoàn tất đăng nhập tài khoản quản trị hoặc kế toán.
              </p>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#174A3A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="signin-otp"
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="000000"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] bg-white text-sm font-mono tracking-widest text-[#202722] focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <>
                <span>{requireOtp ? 'Xác nhận và đăng nhập' : 'Đăng nhập'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-sm text-[#606B65] mt-6 pt-5 border-t border-[#E5E7E2]">
          Chưa có tài khoản?{' '}
          <Link to="/auth/signup" className="font-medium text-[#174A3A] hover:underline">
            Đăng ký tài khoản mới
          </Link>
        </p>
      </div>
    </div>
  );
};
