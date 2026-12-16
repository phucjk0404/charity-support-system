import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, User, KeyRound, ShieldAlert, ArrowRight, HeartHandshake, Loader2, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError, isAuthBackendUnreachable } from '../../api/auth.api';
import { Account, Role } from '../../types/domain';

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

/** SignInForm — Presentation Form (UC 2.1: Đăng nhập + OTP cho Admin/Kế toán) */
export const SignInForm: React.FC = () => {
  const { signIn, applyAuthenticatedSession } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const locState = (location.state as SignInLocationState | null) || null;

  const [username, setUsername] = useState(locState?.registeredUsername || 'nhahaotam');
  const [password, setPassword] = useState(locState?.registeredUsername ? '' : 'MatKhau123');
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
      setError('Vui lòng nhập mã OTP 6 chữ số.');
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
      setError(extractAuthApiError(err, 'Sai tên đăng nhập, mật khẩu hoặc mã OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-3">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-primary-900">Đăng nhập hệ thống</h1>
          <p className="text-sm text-slate-600 mt-1">
            Truy cập bằng tài khoản đã đăng ký (Phiên JWT 30 phút không hoạt động / tối đa 24h)
          </p>
        </div>

        {notice && !error && (
          <div
            role="status"
            className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signin-username" className="block text-sm font-medium text-slate-700 mb-1.5">
              Tên đăng nhập hoặc Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signin-username"
                type="text"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setRequireOtp(false);
                  setOtp('');
                  setOtpAccountId('');
                  setOtpChallengeToken('');
                }}
                placeholder="VD: nhahaotam, admin, ketoan"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="signin-password" className="block text-sm font-medium text-slate-700">
                Mật khẩu
              </label>
              <Link to="/auth/forgot-password" className="text-xs font-medium text-primary-700 hover:underline">
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự gồm chữ và số"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
              />
            </div>
          </div>

          {requireOtp && (
            <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-200 space-y-2">
              <label htmlFor="signin-otp" className="block text-sm font-semibold text-primary-900">
                Xác thực 2 lớp (TOTP) — Bắt buộc cho Quản trị viên & Kế toán
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-primary-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="signin-otp"
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Nhập mã 6 số (Demo: 123456)"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-primary-300 bg-white text-sm font-mono tracking-widest focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <>
                <span>{requireOtp ? 'Xác nhận OTP & Đăng nhập' : 'Đăng nhập'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
          <p className="font-semibold text-slate-700">Tài khoản thử nghiệm nhanh (Mật khẩu: MatKhau123):</p>
          <p>
            <code>nhahaotam</code> • <code>tinhnguyenvien</code> • <code>nguoithuhuong</code> •{' '}
            <code>admin</code> (OTP: 123456) • <code>ketoan</code> (OTP: 123456)
          </p>
        </div>

        <p className="text-center text-sm text-slate-600 mt-5">
          Chưa có tài khoản?{' '}
          <Link to="/auth/signup" className="font-semibold text-primary-700 hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
