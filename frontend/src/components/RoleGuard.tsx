import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, LogIn, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_LABELS, Role } from '../types/domain';

interface RoleGuardProps {
  allowedRoles: Role[];
  children: React.ReactNode;
}

/**
 * RoleGuard — Bảo vệ tuyến đường phía trình duyệt (Client-side RBAC khớp AS01 Mục 7.3.1
 * & Describe the Run-time Architecture Mục 2.8.2).
 * Không thay thế kiểm soát phía Server (SecurityFilter + @PreAuthorize), mà giúp đồng bộ UX
 * 401 (chưa đăng nhập) / 403 (sai vai trò) ngay trên WebClientProcess.
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { currentUser } = useAppStore();

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <LogIn className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-xl font-bold text-primary-900">Yêu cầu đăng nhập (401)</h1>
        <p className="text-sm text-slate-600">
          Vui lòng đăng nhập bằng tài khoản phù hợp ({allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}) để truy cập
          chức năng này.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/auth/signin"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập ngay
          </Link>
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về trang chiến dịch
          </Link>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-red-200 shadow-sm p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-xl font-bold text-red-800">Không có quyền truy cập (403 Forbidden)</h1>
        <p className="text-sm text-slate-600">
          Tài khoản hiện tại có vai trò <strong>{ROLE_LABELS[currentUser.role]}</strong>. Chức năng này chỉ dành cho:{' '}
          <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}</strong>.
        </p>
        <div className="pt-2">
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại danh sách chiến dịch
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
