import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  HeartHandshake,
  Compass,
  Heart,
  History,
  HandHelping,
  ClipboardList,
  Award,
  LifeBuoy,
  FileText,
  Receipt,
  Users,
  Megaphone,
  UserCheck,
  FileCheck2,
  BarChart3,
  Bell,
  LogOut,
  LogIn,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_LABELS, Role } from '../types/domain';
import { formatDateTime } from '../utils/format';
import { ToastContainer } from './ToastContainer';
import { StatusBadge } from './StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  formTag: string;
}

const ROLE_NAV: Record<Role, NavItem[]> = {
  DONOR: [
    { to: '/campaigns', label: 'Khám phá chiến dịch', icon: <Compass className="w-4 h-4" />, formTag: 'UC 2.4' },
    { to: '/donor/donate', label: 'Thực hiện quyên góp', icon: <Heart className="w-4 h-4" />, formTag: 'UC 2.5 / 2.18' },
    { to: '/donor/history', label: 'Lịch sử quyên góp', icon: <History className="w-4 h-4" />, formTag: 'UC 2.6' },
  ],
  VOLUNTEER: [
    { to: '/campaigns', label: 'Khám phá chiến dịch', icon: <Compass className="w-4 h-4" />, formTag: 'UC 2.4' },
    { to: '/volunteer/register', label: 'Đăng ký tình nguyện', icon: <HandHelping className="w-4 h-4" />, formTag: 'UC 2.7' },
    { to: '/volunteer/registered', label: 'Chiến dịch đã đăng ký', icon: <ClipboardList className="w-4 h-4" />, formTag: 'UC 2.8' },
    { to: '/volunteer/history', label: 'Lịch sử tham gia', icon: <Award className="w-4 h-4" />, formTag: 'UC 2.9' },
  ],
  BENEFICIARY: [
    { to: '/campaigns', label: 'Khám phá chiến dịch', icon: <Compass className="w-4 h-4" />, formTag: 'UC 2.4' },
    { to: '/beneficiary/request', label: 'Đăng ký nhận hỗ trợ', icon: <LifeBuoy className="w-4 h-4" />, formTag: 'UC 2.10' },
    { to: '/beneficiary/requests', label: 'Hồ sơ đã gửi', icon: <FileText className="w-4 h-4" />, formTag: 'UC 2.11' },
    { to: '/beneficiary/history', label: 'Lịch sử nhận hỗ trợ', icon: <Receipt className="w-4 h-4" />, formTag: 'UC 2.12' },
  ],
  ADMIN: [
    { to: '/admin/campaigns', label: 'Quản lý chiến dịch', icon: <Megaphone className="w-4 h-4" />, formTag: 'UC 2.16' },
    { to: '/admin/users', label: 'Quản lý người dùng', icon: <Users className="w-4 h-4" />, formTag: 'UC 2.13' },
    { to: '/admin/review-volunteers', label: 'Duyệt đơn tình nguyện', icon: <UserCheck className="w-4 h-4" />, formTag: 'UC 2.15 / 2.19' },
    { to: '/admin/review-support', label: 'Duyệt hồ sơ hỗ trợ', icon: <FileCheck2 className="w-4 h-4" />, formTag: 'UC 2.14 / 2.19' },
  ],
  ACCOUNTANT: [
    { to: '/accountant/reports', label: 'Báo cáo tài chính & Thu chi', icon: <BarChart3 className="w-4 h-4" />, formTag: 'UC 2.17 / 2.20' },
    { to: '/campaigns', label: 'Tra cứu chiến dịch', icon: <Compass className="w-4 h-4" />, formTag: 'UC 2.4' },
  ],
};

const ALL_ROLES: Role[] = ['DONOR', 'VOLUNTEER', 'BENEFICIARY', 'ADMIN', 'ACCOUNTANT'];

export const Layout: React.FC = () => {
  const { currentUser, switchRoleDemo, signOut, notifications } = useAppStore();
  const navigate = useNavigate();
  const [showNoti, setShowNoti] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = currentUser
    ? ROLE_NAV[currentUser.role]
    : [{ to: '/campaigns', label: 'Khám phá chiến dịch', icon: <Compass className="w-4 h-4" />, formTag: 'UC 2.4' }];

  const userNotis = currentUser
    ? notifications.filter((n) => currentUser.role === 'ADMIN' || n.recipientAccountId === currentUser.accountId)
    : [];

  const handleQuickRole = (role: Role) => {
    switchRoleDemo(role);
    const defaultPaths: Record<Role, string> = {
      DONOR: '/campaigns',
      VOLUNTEER: '/volunteer/registered',
      BENEFICIARY: '/beneficiary/requests',
      ADMIN: '/admin/campaigns',
      ACCOUNTANT: '/accountant/reports',
    };
    navigate(defaultPaths[role]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Demo Role Switcher Ribbon (Tiện kiểm thử nhanh 5 vai trò OOAD) */}
      <div className="bg-primary-900 text-cyan-50 border-b border-primary-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
            <span>Chế độ Xem nhanh 5 Vai trò (RBAC Demo):</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_ROLES.map((r) => {
              const active = currentUser?.role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleQuickRole(r)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-cta-500 text-white shadow-sm'
                      : 'bg-primary-800/80 text-cyan-100 hover:bg-primary-700'
                  }`}
                >
                  {ROLE_LABELS[r]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/campaigns" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-sm group-hover:bg-primary-700 transition-colors">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <span className="block font-heading font-bold text-primary-900 text-base leading-tight">
                Kết Nối Yêu Thương
              </span>
              <span className="block text-[11px] text-slate-500 font-medium">
                Minh bạch • Tin cậy • Cộng đồng
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Điều hướng chính">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-primary-50 text-primary-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNoti((v) => !v)}
                  aria-label="Hộp thư thông báo"
                  className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-primary-700 transition-colors cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {userNotis.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cta-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {userNotis.length}
                    </span>
                  )}
                </button>

                {showNoti && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                      <span className="text-sm font-heading font-semibold text-primary-900">
                        Thông báo hệ thống (UC 2.19)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNoti(false)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {userNotis.length === 0 ? (
                        <p className="p-4 text-sm text-slate-500 text-center">Chưa có thông báo nào.</p>
                      ) : (
                        userNotis.map((n) => (
                          <div key={n.notificationId} className="p-3.5 hover:bg-slate-50 transition-colors">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                              <StatusBadge status={n.deliveryStatus} />
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.content}</p>
                            <p className="text-[11px] text-slate-400 mt-1.5">{formatDateTime(n.createdAt)}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentUser ? (
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-900 leading-tight">{currentUser.fullName}</p>
                  <p className="text-[11px] text-primary-700 font-medium">{ROLE_LABELS[currentUser.role]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    navigate('/auth/signin');
                  }}
                  title="Đăng xuất"
                  className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/auth/signin"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-primary-700 hover:bg-primary-50 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Đăng nhập
                </Link>
                <Link
                  to="/auth/signup"
                  className="inline-flex items-center px-3.5 py-2 rounded-lg text-sm font-semibold bg-cta-500 text-white hover:bg-cta-600 transition-colors"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-primary-50 text-primary-700 font-semibold' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  {item.label}
                </span>
                <span className="text-[11px] text-slate-400">{item.formTag}</span>
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-primary-600" />
            <span>
              <strong className="text-slate-700">Hệ Thống Hỗ Trợ Hoạt Động Từ Thiện</strong> — Bài tập lớn OOAD (Nhóm 5, UET-VNU)
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/auth/signin" className="hover:text-primary-700">Đăng nhập (UC 2.1)</Link>
            <Link to="/auth/signup" className="hover:text-primary-700">Đăng ký (UC 2.2)</Link>
            <Link to="/auth/forgot-password" className="hover:text-primary-700">Quên mật khẩu (UC 2.3)</Link>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};
