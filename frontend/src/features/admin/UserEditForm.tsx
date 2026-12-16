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
      className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl max-w-md w-full shadow-lg border border-[#E5E7E2] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs text-[#606B65]">Cập nhật thông tin tài khoản</p>
            <h2 className="font-editorial text-lg font-semibold text-[#202722]">@{account.username}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng"
            className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div>
            <label htmlFor="ue-name" className="block text-xs font-medium text-[#202722] mb-1">
              Họ và tên <span className="text-[#A62C2B]">*</span>
            </label>
            <input
              id="ue-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
            />
          </div>
          <div>
            <label htmlFor="ue-email" className="block text-xs font-medium text-[#202722] mb-1">
              Email <span className="text-[#A62C2B]">*</span>
            </label>
            <input
              id="ue-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
            />
          </div>
          <div>
            <label htmlFor="ue-phone" className="block text-xs font-medium text-[#202722] mb-1">
              Số điện thoại
            </label>
            <input
              id="ue-phone"
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] tabular-nums focus:outline-none focus:border-[#174A3A]"
            />
          </div>
          <div>
            <label htmlFor="ue-role" className="block text-xs font-medium text-[#202722] mb-1">
              Vai trò tài khoản
            </label>
            <select
              id="ue-role"
              value={role}
              disabled={isSelf}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A] disabled:bg-[#F3F2EC] disabled:text-[#606B65] disabled:cursor-not-allowed"
            >
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {isSelf && (
              <p className="text-xs text-[#606B65] mt-1">
                Không thể tự thay đổi vai trò của tài khoản đang đăng nhập.
              </p>
            )}
          </div>

          {role === 'VOLUNTEER' && (
            <div className="space-y-3 pt-3 border-t border-[#E5E7E2]">
              <p className="text-xs font-medium text-[#174A3A]">Thông tin Tình nguyện viên</p>
              <div>
                <label htmlFor="ue-skills" className="block text-xs font-medium text-[#202722] mb-1">
                  Kỹ năng
                </label>
                <input
                  id="ue-skills"
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="VD: Sơ cứu, hậu cần, truyền thông..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
                />
              </div>
              <div>
                <label htmlFor="ue-avail" className="block text-xs font-medium text-[#202722] mb-1">
                  Thời gian rảnh
                </label>
                <input
                  id="ue-avail"
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="VD: Cuối tuần, buổi tối..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
                />
              </div>
            </div>
          )}

          {role === 'BENEFICIARY' && (
            <div className="space-y-3 pt-3 border-t border-[#E5E7E2]">
              <p className="text-xs font-medium text-[#174A3A]">Thông tin Người thụ hưởng</p>
              <div>
                <label htmlFor="ue-address" className="block text-xs font-medium text-[#202722] mb-1">
                  Địa chỉ
                </label>
                <input
                  id="ue-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Địa chỉ thường trú hoặc nơi tiếp nhận hỗ trợ"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
                />
              </div>
              <div>
                <label htmlFor="ue-circumstance" className="block text-xs font-medium text-[#202722] mb-1">
                  Tóm tắt hoàn cảnh
                </label>
                <textarea
                  id="ue-circumstance"
                  rows={2}
                  value={circumstanceSummary}
                  onChange={(e) => setCircumstanceSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7E2]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#FAF9F6] cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
