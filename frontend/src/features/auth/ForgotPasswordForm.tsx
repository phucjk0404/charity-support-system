import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, User, CheckCircle2, ArrowLeft, Lock, ShieldAlert, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { authApi, extractAuthApiError } from '../../api/auth.api';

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
      setRecoveryToken('');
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

    if (!recoveryToken.trim()) {
      setError('Vui lòng nhập mã xác nhận 6 chữ số đã được gửi tới email của bạn.');
      return;
    }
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
        title: 'Đặt lại mật khẩu thành công',
        description: 'Vui lòng đăng nhập lại bằng mật khẩu mới.',
      });
      setStep('DONE');
    } catch (err) {
      setError(extractAuthApiError(err, 'Không thể đặt lại mật khẩu. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8">
      <div className="bg-white rounded-xl border border-[#E5E7E2] p-7 sm:p-8">
        <h1 className="font-editorial text-2xl font-medium text-[#202722]">Khôi phục mật khẩu</h1>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-[#FDF1F1] border border-[#EFCAC9] text-xs text-[#8E2322] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'VERIFY' && (
          <form onSubmit={handleVerifyAccount} className="mt-4 space-y-4">
            <p className="text-sm text-[#606B65] leading-relaxed">
              Nhập tên đăng nhập (hoặc email) và thông tin liên hệ đã đăng ký để xác minh tài khoản của bạn.
            </p>
            <div>
              <label htmlFor="fp-account" className="block text-sm font-medium text-[#202722] mb-1.5">
                Tên đăng nhập hoặc Email *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-account"
                  type="text"
                  required
                  value={accountInput}
                  onChange={(e) => setAccountInput(e.target.value)}
                  placeholder="Nhập tên đăng nhập hoặc email"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-contact" className="block text-sm font-medium text-[#202722] mb-1.5">
                Email hoặc Số điện thoại xác minh *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-contact"
                  type="text"
                  required
                  value={recoveryContact}
                  onChange={(e) => setRecoveryContact(e.target.value)}
                  placeholder="Email hoặc số điện thoại đã đăng ký"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate('/auth/signin')}
                className="w-1/3 py-2.5 rounded-lg border border-[#E5E7E2] hover:bg-[#FAF9F6] text-[#202722] font-medium text-sm transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xác minh...</span>
                  </>
                ) : (
                  <span>Tiếp tục</span>
                )}
              </button>
            </div>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
            <p className="text-sm text-[#606B65]">
              Đã gửi mã xác nhận dùng 1 lần tới email của tài khoản{' '}
              <strong className="font-medium text-[#202722]">{verifiedUsername}</strong>. Vui lòng kiểm tra hộp thư (Mailpit) và nhập mã để đặt mật khẩu mới.
            </p>
            <div>
              <label htmlFor="fp-code" className="block text-sm font-medium text-[#202722] mb-1.5">
                Mã xác nhận khôi phục (6 chữ số) *
              </label>
              <input
                id="fp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={recoveryToken}
                onChange={(e) => setRecoveryToken(e.target.value)}
                placeholder="Nhập mã 6 chữ số từ email"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm tracking-widest font-mono focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
              />
            </div>
            <div>
              <label htmlFor="fp-newpw" className="block text-sm font-medium text-[#202722] mb-1.5">
                Mật khẩu mới *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-newpw"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
                />
              </div>
            </div>
            <div>
              <label htmlFor="fp-confirmpw" className="block text-sm font-medium text-[#202722] mb-1.5">
                Xác nhận mật khẩu mới *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#606B65] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-confirmpw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#E5E7E2] text-sm focus:outline-none focus:border-[#174A3A] focus:ring-2 focus:ring-[#174A3A]/15"
                />
              </div>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate('/auth/signin')}
                className="w-1/3 py-2.5 rounded-lg border border-[#E5E7E2] hover:bg-[#FAF9F6] text-[#202722] font-medium text-sm transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : (
                  <span>Cập nhật mật khẩu</span>
                )}
              </button>
            </div>
          </form>
        )}

        {step === 'DONE' && (
          <div className="mt-5 text-center space-y-3 py-3">
            <CheckCircle2 className="w-10 h-10 text-[#1E6F4E] mx-auto" />
            <p className="text-sm font-medium text-[#202722]">Mật khẩu của bạn đã được cập nhật.</p>
            <p className="text-xs text-[#606B65] leading-relaxed">
              Các phiên đăng nhập trước đó trên thiết bị khác đã được đăng xuất để đảm bảo an toàn cho tài khoản.
            </p>
            <button
              type="button"
              onClick={() =>
                navigate('/auth/signin', {
                  state: {
                    registeredUsername: verifiedUsername,
                    notice: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.',
                  },
                })
              }
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#174A3A] text-white text-sm font-medium hover:bg-[#10382C] cursor-pointer"
            >
              Đăng nhập ngay
            </button>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-[#E5E7E2]">
          <Link
            to="/auth/signin"
            className="inline-flex items-center gap-1.5 text-sm text-[#606B65] hover:text-[#174A3A]"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
};
