import React, { useState } from 'react';
import { X, Save, AlertCircle, Loader2 } from 'lucide-react';
import { Account, ROLE_LABELS, Role } from '../../types/domain';
import { extractAdminApiError } from '../../api/admin.api';

interface UserEditFormProps {
  account: Account;
  isSelf?: boolean;
  onSave: (patch: Partial<Account>) => Promise<void> | void;
  onClose: () => void;
}

/** UserEditForm — Presentation Form (UC 2.13: Chỉnh sửa thông tin người dùng) */
export const UserEditForm: React.FC<UserEditFormProps> = ({ account, isSelf = false, onSave, onClose }) => {
  const [fullName, setFullName] = useState(account.fullName || '');
  const [email, setEmail] = useState(account.email || '');
  const [phoneNumber, setPhoneNumber] = useState(account.phoneNumber || '');
  const [role, setRole] = useState<Role>(account.role);
  const [skills, setSkills] = useState(account.skills || '');
  const [availability, setAvailability] = useState(account.availability || '');
  const [address, setAddress] = useState(account.address || '');
  const [circumstanceSummary, setCircumstanceSummary] = useState(account.circumstanceSummary || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setError('Họ tên và địa chỉ email không được để trống.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        role,
        version: account.version,
        ...(role === 'VOLUNTEER'
          ? { skills: skills.trim(), availability: availability.trim() }
          : {}),
        ...(role === 'BENEFICIARY'
          ? { address: address.trim(), circumstanceSummary: circumstanceSummary.trim() }
          : {}),
      });
      onClose();
    } catch (err) {
      setError(extractAdminApiError(err, 'Không thể lưu thay đổi tài khoản. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <p className="text-[11px] font-semibold text-primary-700">UserEditForm — UC 2.13</p>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Cập nhật tài khoản ({account.username})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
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

          {role === 'VOLUNTEER' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Hồ sơ Tình nguyện viên</p>
              <div>
                <label htmlFor="ue-skills" className="block text-xs font-semibold text-slate-700 mb-1">
                  Kỹ năng
                </label>
                <input
                  id="ue-skills"
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="VD: Sơ cứu, hậu cần, truyền thông..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ue-avail" className="block text-xs font-semibold text-slate-700 mb-1">
                  Thời gian rảnh
                </label>
                <input
                  id="ue-avail"
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="VD: Cuối tuần, buổi tối..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          )}

          {role === 'BENEFICIARY' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Hồ sơ Người thụ hưởng</p>
              <div>
                <label htmlFor="ue-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  Địa chỉ
                </label>
                <input
                  id="ue-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Địa chỉ thường trú / nơi tiếp nhận hỗ trợ"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ue-circumstance" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tóm tắt hoàn cảnh
                </label>
                <textarea
                  id="ue-circumstance"
                  rows={2}
                  value={circumstanceSummary}
                  onChange={(e) => setCircumstanceSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Lưu thay đổi (v{account.version + 1})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
