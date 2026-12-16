import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, LogIn, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_LABELS, Role } from '../types/domain';

interface RoleGuardProps {
  allowedRoles: Role[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { currentUser } = useAppStore();

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-xl border border-[#E5E7E2] p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#EDF4F1] text-[#174A3A] mx-auto">
          <LogIn className="w-5 h-5" />
        </div>
        <h1 className="font-editorial text-xl font-semibold text-[#202722]">Vui lòng đăng nhập để tiếp tục</h1>
        <p className="text-sm text-[#606B65] leading-relaxed">
          Chức năng này dành cho tài khoản thuộc nhóm{' '}
          <strong className="text-[#202722]">{allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}</strong>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/auth/signin"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập ngay
          </Link>
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-[#202722] text-sm font-medium transition-colors"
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
      <div className="max-w-lg mx-auto my-12 bg-white rounded-xl border border-[#E8C8C8] p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#FBF1F1] text-[#A62C2B] mx-auto">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h1 className="font-editorial text-xl font-semibold text-[#A62C2B]">Không có quyền truy cập</h1>
        <p className="text-sm text-[#606B65] leading-relaxed">
          Tài khoản hiện tại thuộc vai trò <strong className="text-[#202722]">{ROLE_LABELS[currentUser.role]}</strong>.
          Trang này chỉ dành cho:{' '}
          <strong className="text-[#202722]">{allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}</strong>.
        </p>
        <div className="pt-2">
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-sm font-medium transition-colors"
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
