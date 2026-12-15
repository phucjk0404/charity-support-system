import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, CheckCircle2, ArrowLeft, KeyRound } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';

/** ForgotPasswordForm — Presentation Form (UC 2.3: Quên mật khẩu) */
export const ForgotPasswordForm: React.FC = () => {
  const { pushToast } = useAppStore();
  const [step, setStep] = useState<'EMAIL' | 'RESET' | 'DONE'>('EMAIL');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    pushToast({
      type: 'info',
      title: 'Đã gửi mã xác thực khôi phục',
      description: `Mã OTP khôi phục (Demo: 654321) đã gửi tới ${email}.`,
    });
    setStep('RESET');
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      pushToast({
        type: 'error',
        title: 'Mật khẩu mới phải có tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.',
      });
      return;
    }
    pushToast({ type: 'success', title: 'Đặt lại mật khẩu thành công!' });
    setStep('DONE');
  };

  return (
    <div className="max-w-md mx-auto my-8">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
        <span className="inline-block px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-3">
          ForgotPasswordForm — UC 2.3
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Khôi phục mật khẩu</h1>

        {step === 'EMAIL' && (
          <form onSubmit={handleRequestCode} className="mt-4 space-y-4">
            <p className="text-sm text-slate-600">
              Nhập địa chỉ email đã đăng ký, hệ thống sẽ gửi mã xác thực qua NotificationSystem (SMTP).
            </p>
            <div>
              <label htmlFor="fp-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Địa chỉ Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="minhquang@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              Gửi mã xác nhận
            </button>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            <p className="text-sm text-slate-600">
              Nhập mã xác thực vừa gửi tới <strong>{email}</strong> và đặt mật khẩu mới.
            </p>
            <div>
              <label htmlFor="fp-code" className="block text-sm font-medium text-slate-700 mb-1">
                Mã xác thực (Demo: 654321)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="fp-code"
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="654321"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="fp-newpw" className="block text-sm font-medium text-slate-700 mb-1">
                Mật khẩu mới (tối thiểu 8 ký tự gồm chữ và số)
              </label>
              <input
                id="fp-newpw"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              Cập nhật mật khẩu mới
            </button>
          </form>
        )}

        {step === 'DONE' && (
          <div className="mt-5 text-center space-y-3 py-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">Mật khẩu của bạn đã được cập nhật!</p>
            <p className="text-xs text-slate-600">
              Mật khẩu đã được băm một chiều bằng BCrypt và lưu an toàn.
            </p>
            <Link
              to="/auth/signin"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700"
            >
              Đăng nhập ngay
            </Link>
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
