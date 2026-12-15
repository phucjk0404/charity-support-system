import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { Account, ROLE_LABELS, Role } from '../../types/domain';

interface UserEditFormProps {
  account: Account;
  isSelf?: boolean;
  onSave: (patch: Partial<Account>) => void;
  onClose: () => void;
}

/** UserEditForm — Presentation Form (UC 2.13: Chỉnh sửa thông tin người dùng) */
export const UserEditForm: React.FC<UserEditFormProps> = ({ account, isSelf = false, onSave, onClose }) => {
  const [fullName, setFullName] = useState(account.fullName);
  const [email, setEmail] = useState(account.email);
  const [phoneNumber, setPhoneNumber] = useState(account.phoneNumber);
  const [role, setRole] = useState<Role>(account.role);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setError('Họ tên và địa chỉ email không được để trống.');
      return;
    }
    onSave({ fullName: fullName.trim(), email: email.trim(), phoneNumber: phoneNumber.trim(), role });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-primary-700">UserEditForm — UC 2.13</p>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Cập nhật tài khoản ({account.username})
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="ue-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Họ và tên *
            </label>
            <input
              id="ue-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ue-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email *
            </label>
            <input
              id="ue-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ue-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Số điện thoại
            </label>
            <input
              id="ue-phone"
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ue-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Vai trò phân quyền (RBAC)
            </label>
            <select
              id="ue-role"
              value={role}
              disabled={isSelf}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
            >
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {isSelf && (
              <p className="text-[11px] text-slate-500 mt-1">
                Không thể tự hạ vai trò Quản trị viên của chính tài khoản đang đăng nhập.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Lưu thay đổi (v{account.version + 1})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
