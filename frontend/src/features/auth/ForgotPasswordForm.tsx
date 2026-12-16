import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, User, CheckCircle2, ArrowLeft, Lock, ShieldAlert, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError } from '../../api/auth.api';

/**
 * ForgotPasswordForm — Presentation Form (UC 2.3: Quên mật khẩu).
 * Khớp chặt AS03 Use Case Design Hình 2.3.4a–c:
 * 1) verifyRecoveryAccount(account, recoveryContact) -> POST /api/auth/forgot-password/verify
 * 2) resetPassword(accountId, recoveryToken, newPassword, confirmPassword) -> POST /api/auth/forgot-password/reset
 */
export const ForgotPasswordForm: React.FC = () => {
  const { pushToast } = useAppStore();
  const navigate = useNavigate();

  const [step, setStep] = useState<'VERIFY' | 'RESET' | 'DONE'>('VERIFY');
  const [accountInput, setAccountInput] = useState('');
  const [recoveryContact, setRecoveryContact] = useState('');
  const [verifiedAccountId, setVerifiedAccountId] = useState('');
  const [verifiedUsername, setVerifiedUsername] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleVerifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!accountInput.trim() || !recoveryContact.trim()) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập/email và thông tin liên hệ xác minh.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.verifyRecoveryAccount({
        account: accountInput.trim(),
        recoveryContact: recoveryContact.trim(),
      });
      setVerifiedAccountId(res.data.accountId);
      setVerifiedUsername(res.data.username);
      setRecoveryToken(res.data.recoveryToken);
      setStep('RESET');
    } catch (err) {
      setError(extractAuthApiError(err, 'Không tìm thấy tài khoản hoặc thông tin xác minh không khớp.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Mật khẩu mới phải có tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({
        accountId: verifiedAccountId,
        recoveryToken,
        newPassword,
        confirmPassword,
      });
      pushToast({
        type: 'success',
        title: 'Đặt lại mật khẩu thành công!',
        description: 'Toàn bộ phiên đăng nhập cũ đã được hủy. Vui lòng đăng nhập lại.',
      });
      setStep('DONE');
    } catch (err) {
      setError(extractAuthApiError(err, 'Không thể đặt lại mật khẩu. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate('/auth/signin');
  };

  return (
    <div className="max-w-md mx-auto my-8">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
        <span className="inline-block px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-3">
          ForgotPasswordForm — UC 2.3
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Khôi phục mật khẩu</h1>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'VERIFY' && (
          <form onSubmit={handleVerifyAccount} className="mt-4 space-y-4">
            <p className="text-sm text-slate-600">
              Nhập tên đăng nhập (hoặc email) và thông tin liên hệ đã đăng ký (email hoặc số điện thoại) để xác minh tài khoản.
            </p>
            <div>
              <label htmlFor="fp-account" className="block text-sm font-medium text-slate-700 mb-1.5">
                Tên đăng nhập hoặc Email *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-account"
                  type="text"
                  required
                  value={accountInput}
                  onChange={(e) => setAccountInput(e.target.value)}
                  placeholder="VD: nhahaotam hoặc minhquang@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-contact" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email hoặc Số điện thoại xác minh *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-contact"
                  type="text"
                  required
                  value={recoveryContact}
                  onChange={(e) => setRecoveryContact(e.target.value)}
                  placeholder="VD: minhquang@gmail.com hoặc 0912345678"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleCancel}
                className="w-1/3 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xác minh...</span>
                  </>
                ) : (
                  <span>Xác minh tài khoản</span>
                )}
              </button>
            </div>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
            <p className="text-sm text-slate-600">
              Đã xác minh tài khoản <strong>{verifiedUsername}</strong>. Nhập mật khẩu mới bên dưới.
            </p>
            <div>
              <label htmlFor="fp-newpw" className="block text-sm font-medium text-slate-700 mb-1">
                Mật khẩu mới * (tối thiểu 8 ký tự gồm chữ và số)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-newpw"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>
            <div>
              <label htmlFor="fp-confirmpw" className="block text-sm font-medium text-slate-700 mb-1">
                Xác nhận mật khẩu mới *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-confirmpw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleCancel}
                className="w-1/3 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : (
                  <span>Cập nhật mật khẩu mới</span>
                )}
              </button>
            </div>
          </form>
        )}

        {step === 'DONE' && (
          <div className="mt-5 text-center space-y-3 py-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">Mật khẩu của bạn đã được cập nhật!</p>
            <p className="text-xs text-slate-600">
              Mật khẩu mới đã được băm một chiều bằng BCrypt, lưu an toàn vào CSDL và hủy toàn bộ phiên cũ.
            </p>
            <button
              type="button"
              onClick={() =>
                navigate('/auth/signin', {
                  state: {
                    registeredUsername: verifiedUsername,
                    notice: 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.',
                  },
                })
              }
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 cursor-pointer"
            >
              Đăng nhập ngay
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-100">
          <Link
            to="/auth/signin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại trang đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
};
