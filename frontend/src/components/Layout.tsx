import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  Menu,
  X,
  RefreshCw,
  CheckCheck,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { NotificationItem, ROLE_LABELS, Role } from '../types/domain';
import { formatDateTime, formatVND } from '../utils/format';
import { ToastContainer } from './ToastContainer';
import { StatusBadge } from './StatusBadge';
import {
  hasRealBackendJwt,
  volunteerApi,
  VolunteerRegistrationDetailDTO,
} from '../api/volunteer.api';
import { supportApi, SupportRequestDTO } from '../api/support.api';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

const ROLE_NAV: Record<Role, NavItem[]> = {
  DONOR: [
    { to: '/campaigns', label: 'Chiến dịch', icon: <Compass className="w-4 h-4" /> },
    { to: '/donor/donate', label: 'Quyên góp', icon: <Heart className="w-4 h-4" /> },
    { to: '/donor/history', label: 'Lịch sử đóng góp', icon: <History className="w-4 h-4" /> },
  ],
  VOLUNTEER: [
    { to: '/campaigns', label: 'Chiến dịch', icon: <Compass className="w-4 h-4" /> },
    { to: '/volunteer/register', label: 'Đăng ký tình nguyện', icon: <HandHelping className="w-4 h-4" /> },
    { to: '/volunteer/registered', label: 'Đơn đã đăng ký', icon: <ClipboardList className="w-4 h-4" /> },
    { to: '/volunteer/history', label: 'Hành trình tham gia', icon: <Award className="w-4 h-4" /> },
  ],
  BENEFICIARY: [
    { to: '/campaigns', label: 'Chiến dịch', icon: <Compass className="w-4 h-4" /> },
    { to: '/beneficiary/request', label: 'Đăng ký nhận hỗ trợ', icon: <LifeBuoy className="w-4 h-4" /> },
    { to: '/beneficiary/requests', label: 'Hồ sơ của tôi', icon: <FileText className="w-4 h-4" /> },
    { to: '/beneficiary/history', label: 'Lịch sử nhận hỗ trợ', icon: <Receipt className="w-4 h-4" /> },
  ],
  ADMIN: [
    { to: '/admin/campaigns', label: 'Quản lý chiến dịch', icon: <Megaphone className="w-4 h-4" /> },
    { to: '/admin/users', label: 'Quản lý người dùng', icon: <Users className="w-4 h-4" /> },
    { to: '/admin/review-volunteers', label: 'Duyệt đơn tình nguyện', icon: <UserCheck className="w-4 h-4" /> },
    { to: '/admin/review-support', label: 'Thẩm định hồ sơ hỗ trợ', icon: <FileCheck2 className="w-4 h-4" /> },
    { to: '/campaigns', label: 'Cổng chiến dịch công khai', icon: <Compass className="w-4 h-4" /> },
  ],
  ACCOUNTANT: [
    { to: '/accountant/reports', label: 'Báo cáo tài chính & Thu chi', icon: <BarChart3 className="w-4 h-4" /> },
    { to: '/campaigns', label: 'Cổng chiến dịch công khai', icon: <Compass className="w-4 h-4" /> },
  ],
};

interface PendingInboxItem {
  id: string;
  kind: 'VOLUNTEER' | 'SUPPORT';
  title: string;
  subtitle: string;
  createdAt: string;
  to: string;
}

function resolveNotificationRoute(role: Role, n: NotificationItem): string {
  const text = `${n.title} ${n.content}`.toLowerCase();
  const isRejected =
    text.includes('chưa được') || text.includes('từ chối') || text.includes('bị từ chối');

  if (role === 'ADMIN') {
    if (text.includes('hỗ trợ') || text.includes('thụ hưởng')) return '/admin/review-support';
    return '/admin/review-volunteers';
  }
  if (role === 'VOLUNTEER') {
    return !isRejected && (text.includes('chấp thuận') || text.includes('phê duyệt'))
      ? '/volunteer/history'
      : '/volunteer/registered';
  }
  if (role === 'BENEFICIARY') {
    return !isRejected && (text.includes('chấp thuận') || text.includes('phê duyệt'))
      ? '/beneficiary/history'
      : '/beneficiary/requests';
  }
  if (role === 'DONOR') return '/donor/history';
  if (role === 'ACCOUNTANT') return '/accountant/reports';
  return '/campaigns';
}

function loadReadIds(accountId?: string): string[] {
  if (!accountId) return [];
  try {
    const raw = localStorage.getItem(`charity_read_noti_ids_${accountId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveReadIds(accountId: string, ids: string[]) {
  try {
    localStorage.setItem(`charity_read_noti_ids_${accountId}`, JSON.stringify(ids.slice(-200)));
  } catch {
    // Ignore storage quota errors
  }
}

export const Layout: React.FC = () => {
  const {
    currentUser,
    signOut,
    notifications: demoNotifications,
    volunteerRegistrations: demoVolRegs,
    supportRequests: demoSupportReqs,
    campaigns: demoCampaigns,
  } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [showNoti, setShowNoti] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiNotifications, setApiNotifications] = useState<NotificationItem[] | null>(null);
  const [apiPendingVols, setApiPendingVols] = useState<VolunteerRegistrationDetailDTO[] | null>(null);
  const [apiPendingSupports, setApiPendingSupports] = useState<SupportRequestDTO[] | null>(null);
  const [loadingNoti, setLoadingNoti] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(currentUser?.accountId));

  useEffect(() => {
    setReadIds(loadReadIds(currentUser?.accountId));
  }, [currentUser?.accountId]);

  const markAsRead = useCallback(
    (ids: string[]) => {
      if (!currentUser?.accountId || ids.length === 0) return;
      setReadIds((prev) => {
        const merged = Array.from(new Set([...prev, ...ids]));
        if (merged.length === prev.length) return prev;
        saveReadIds(currentUser.accountId, merged);
        return merged;
      });
    },
    [currentUser?.accountId]
  );

  const isAuthPage = location.pathname.startsWith('/auth/');
  const isWorkspaceRole =
    Boolean(currentUser) &&
    (currentUser?.role === 'ADMIN' || currentUser?.role === 'ACCOUNTANT') &&
    !isAuthPage;

  const navItems: NavItem[] = currentUser
    ? ROLE_NAV[currentUser.role]
    : [{ to: '/campaigns', label: 'Chiến dịch đang mở', icon: <Compass className="w-4 h-4" /> }];

  const fetchInbox = useCallback(async () => {
    if (!currentUser || !hasRealBackendJwt()) {
      setApiNotifications(null);
      setApiPendingVols(null);
      setApiPendingSupports(null);
      return;
    }
    setLoadingNoti(true);
    try {
      if (currentUser.role === 'ADMIN') {
        const [notiRes, volRes, supRes] = await Promise.all([
          volunteerApi.allNotificationsForAdmin().catch(() => null),
          volunteerApi.listRegistrationsForAdmin('PENDING').catch(() => null),
          supportApi.listPendingForAdmin().catch(() => null),
        ]);
        if (notiRes?.data) setApiNotifications(notiRes.data);
        if (volRes?.data) setApiPendingVols(volRes.data);
        if (supRes?.data) setApiPendingSupports(supRes.data);
      } else {
        const res = await volunteerApi.myNotifications().catch(() => null);
        if (res?.data) setApiNotifications(res.data);
        setApiPendingVols(null);
        setApiPendingSupports(null);
      }
    } finally {
      setLoadingNoti(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void fetchInbox();
  }, [fetchInbox, location.pathname]);

  useEffect(() => {
    setShowNoti(false);
  }, [location.pathname]);

  const userNotis: NotificationItem[] = currentUser
    ? apiNotifications !== null
      ? apiNotifications
      : demoNotifications.filter(
          (n) => currentUser.role === 'ADMIN' || n.recipientAccountId === currentUser.accountId
        )
    : [];

  const adminPendingItems: PendingInboxItem[] =
    currentUser?.role === 'ADMIN'
      ? [
          ...(apiPendingVols !== null
            ? apiPendingVols.map((v) => ({
                id: `VOL-${v.registrationId}`,
                kind: 'VOLUNTEER' as const,
                title: `Đơn tình nguyện mới: ${v.volunteerName}`,
                subtitle: `${v.campaignName} (${v.registrationId})`,
                createdAt: v.registeredAt,
                to: '/admin/review-volunteers',
              }))
            : demoVolRegs
                .filter((v) => v.reviewStatus === 'PENDING')
                .map((v) => ({
                  id: `VOL-${v.registrationId}`,
                  kind: 'VOLUNTEER' as const,
                  title: `Đơn tình nguyện mới: ${v.volunteerName}`,
                  subtitle: `${demoCampaigns.find((c) => c.campaignId === v.campaignId)?.campaignName || v.campaignId} (${v.registrationId})`,
                  createdAt: v.registeredAt,
                  to: '/admin/review-volunteers',
                }))),
          ...(apiPendingSupports !== null
            ? apiPendingSupports.map((s) => ({
                id: `SUP-${s.requestId}`,
                kind: 'SUPPORT' as const,
                title: `Hồ sơ hỗ trợ mới: ${s.beneficiaryName}`,
                subtitle: `${s.campaignName || s.campaignId} • Đề nghị ${formatVND(s.requestedAmount)}`,
                createdAt: s.submittedAt,
                to: '/admin/review-support',
              }))
            : demoSupportReqs
                .filter((s) => s.reviewStatus === 'PENDING')
                .map((s) => ({
                  id: `SUP-${s.requestId}`,
                  kind: 'SUPPORT' as const,
                  title: `Hồ sơ hỗ trợ mới: ${s.beneficiaryName}`,
                  subtitle: `${demoCampaigns.find((c) => c.campaignId === s.campaignId)?.campaignName || s.campaignId} • Đề nghị ${formatVND(s.requestedAmount)}`,
                  createdAt: s.submittedAt,
                  to: '/admin/review-support',
                }))),
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];

  const readIdSet = new Set(readIds);

  const unreadIndicatorCount =
    currentUser?.role === 'ADMIN'
      ? adminPendingItems.filter((item) => !readIdSet.has(item.id)).length
      : userNotis.filter((n) => !readIdSet.has(n.notificationId)).length;

  const handleMarkAllRead = () => {
    if (currentUser?.role === 'ADMIN') {
      markAsRead([
        ...adminPendingItems.map((i) => i.id),
        ...userNotis.map((n) => n.notificationId),
      ]);
    } else {
      markAsRead(userNotis.map((n) => n.notificationId));
    }
  };

  const handleSignOut = () => {
    setShowNoti(false);
    setMobileOpen(false);
    setApiNotifications(null);
    setApiPendingVols(null);
    setApiPendingSupports(null);
    signOut();
    navigate('/auth/signin');
  };

  const renderNotificationDropdown = () => {
    if (!currentUser) return null;
    const isAdmin = currentUser.role === 'ADMIN';
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            const next = !showNoti;
            setShowNoti(next);
            if (next) void fetchInbox();
          }}
          aria-label="Hộp thư thông báo"
          className="relative p-2 rounded-lg text-[#606B65] hover:bg-[#F3F2EC] hover:text-[#202722] transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unreadIndicatorCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C65D32] text-white text-[10px] font-semibold leading-4 text-center tabular-nums"
              aria-hidden="true"
            >
              {unreadIndicatorCount > 9 ? '9+' : unreadIndicatorCount}
            </span>
          )}
        </button>

        {showNoti && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg shadow-lg border border-[#E5E7E2] z-40 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E5E7E2] flex items-center justify-between gap-2 bg-[#FAF9F6]">
              <span className="text-sm font-semibold text-[#202722]">Thông báo</span>
              <div className="flex items-center gap-1">
                {unreadIndicatorCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#174A3A] hover:bg-[#EDF4F1] transition-colors cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Đã đọc hết
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void fetchInbox()}
                  disabled={loadingNoti}
                  aria-label="Làm mới thông báo"
                  className="text-[#606B65] hover:text-[#202722] cursor-pointer p-1 rounded"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingNoti ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowNoti(false)}
                  aria-label="Đóng thông báo"
                  className="text-[#606B65] hover:text-[#202722] cursor-pointer p-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#E5E7E2]">
              {isAdmin && (
                <div>
                  <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#174A3A]">
                      Đơn mới chờ xét duyệt ({adminPendingItems.length})
                    </span>
                  </div>
                  {adminPendingItems.length === 0 ? (
                    <p className="px-4 py-3.5 text-xs text-[#606B65]">
                      Hiện không có đơn tình nguyện hay hồ sơ hỗ trợ nào chờ duyệt.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E7E2]">
                      {adminPendingItems.map((item) => {
                        const isUnread = !readIdSet.has(item.id);
                        return (
                          <Link
                            key={item.id}
                            to={item.to}
                            onClick={() => {
                              markAsRead([item.id]);
                              setShowNoti(false);
                            }}
                            className={`block p-3.5 hover:bg-[#FAF9F6] transition-colors ${
                              isUnread ? 'bg-[#F5F8F6]' : 'bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-medium text-[#202722] leading-snug flex items-center gap-1.5">
                                {isUnread && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[#C65D32] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{item.title}</span>
                              </p>
                              <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#FBF5EC] border border-[#E8D5BA] text-[#9A5B13] text-[10px] font-medium">
                                {item.kind === 'VOLUNTEER' ? 'TNV' : 'Hỗ trợ'}
                              </span>
                            </div>
                            <p className="text-xs text-[#606B65] mt-1 leading-relaxed">{item.subtitle}</p>
                            <p className="text-[11px] text-[#606B65] mt-1 tabular-nums">
                              Gửi lúc: {formatDateTime(item.createdAt)}
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div>
                {isAdmin && (
                  <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E5E7E2]">
                    <span className="text-[11px] font-semibold text-[#606B65]">
                      Thông báo kết quả đã gửi ({userNotis.length})
                    </span>
                  </div>
                )}
                {userNotis.length === 0 ? (
                  <p className="p-5 text-sm text-[#606B65] text-center">
                    {isAdmin ? 'Chưa có thông báo kết quả nào được gửi.' : 'Bạn chưa có thông báo mới.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E7E2]">
                    {userNotis.map((n) => {
                      const isUnread = !isAdmin && !readIdSet.has(n.notificationId);
                      return (
                        <Link
                          key={n.notificationId}
                          to={resolveNotificationRoute(currentUser.role, n)}
                          onClick={() => {
                            markAsRead([n.notificationId]);
                            setShowNoti(false);
                          }}
                          className={`block p-3.5 hover:bg-[#FAF9F6] transition-colors ${
                            isUnread ? 'bg-[#F5F8F6]' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-xs leading-snug flex items-center gap-1.5 ${
                                isUnread ? 'font-semibold text-[#202722]' : 'font-medium text-[#4C5651]'
                              }`}
                            >
                              {isUnread && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-[#C65D32] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{n.title}</span>
                            </p>
                            {isAdmin && <StatusBadge status={n.deliveryStatus} context="notification" />}
                          </div>
                          <p className="text-xs text-[#606B65] mt-1 leading-relaxed">{n.content}</p>
                          <p className="text-[11px] text-[#606B65] mt-1.5 tabular-nums">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  /* ==================== SHELL 1: OPERATIONS WORKSPACE (ADMIN & ACCOUNTANT) ==================== */
  if (isWorkspaceRole && currentUser) {
    const workspaceTitle =
      currentUser.role === 'ADMIN' ? 'Điều hành & Quản trị' : 'Kế toán & Minh bạch tài chính';

    const sidebarContent = (
      <div className="flex flex-col h-full bg-white border-r border-[#E5E7E2]">
        <div className="px-5 h-16 flex items-center justify-between border-b border-[#E5E7E2]">
          <Link to="/campaigns" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-[#174A3A] text-white flex items-center justify-center">
              <HeartHandshake className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-semibold text-[#202722]">Kết Nối Yêu Thương</span>
              <span className="block text-[11px] text-[#606B65]">{workspaceTitle}</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng thanh điều hướng"
            className="lg:hidden p-1.5 rounded-md text-[#606B65] hover:bg-[#F3F2EC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Điều hướng quản trị">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#174A3A] text-white font-medium'
                    : 'text-[#202722] hover:bg-[#F3F2EC]'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[#E5E7E2] bg-[#FAF9F6]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#202722] truncate">{currentUser.fullName}</p>
              <p className="text-xs text-[#606B65] truncate">{ROLE_LABELS[currentUser.role]}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="p-2 rounded-lg text-[#606B65] hover:bg-[#FDF1F1] hover:text-[#A62C2B] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );

    return (
      <div className="min-h-screen flex bg-[#FAF9F6] text-[#202722]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#202722]/40"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          {/* Compact Workspace Topbar */}
          <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E7E2] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu quản trị"
                className="lg:hidden p-2 rounded-lg text-[#606B65] hover:bg-[#F3F2EC] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="text-sm font-medium text-[#606B65] truncate">
                {navItems.find((i) => location.pathname.startsWith(i.to))?.label || workspaceTitle}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {renderNotificationDropdown()}
              <button
                type="button"
                onClick={handleSignOut}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7E2] text-xs font-medium text-[#606B65] hover:text-[#202722] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Đăng xuất
              </button>
            </div>
          </header>

          <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
            <Outlet />
          </main>
        </div>

        <ToastContainer />
      </div>
    );
  }

  /* ==================== SHELL 2: PUBLIC & COMMUNITY SHELL ==================== */
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#202722]">
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7E2]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/campaigns" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-lg bg-[#174A3A] text-white flex items-center justify-center group-hover:bg-[#10382C] transition-colors">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="block font-semibold text-[#202722] text-[15px]">
                Kết Nối Yêu Thương
              </span>
              <span className="block text-[11px] text-[#606B65]">
                Quỹ thiện nguyện minh bạch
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
                  `flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#F1F6F4] text-[#174A3A] font-medium'
                      : 'text-[#606B65] hover:bg-[#FAF9F6] hover:text-[#202722]'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {renderNotificationDropdown()}

            {currentUser ? (
              <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-[#E5E7E2]">
                <div className="text-right leading-tight">
                  <p className="text-sm font-medium text-[#202722]">{currentUser.fullName}</p>
                  <p className="text-xs text-[#606B65]">{ROLE_LABELS[currentUser.role]}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                  className="p-2 rounded-lg text-[#606B65] hover:bg-[#FDF1F1] hover:text-[#A62C2B] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/auth/signin"
                  className="px-3.5 py-2 rounded-lg text-sm font-medium text-[#202722] hover:bg-[#F3F2EC] transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/auth/signup"
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-[#174A3A] text-white hover:bg-[#10382C] transition-colors"
                >
                  Tham gia
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 rounded-lg text-[#606B65] hover:bg-[#F3F2EC] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E5E7E2] bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm ${
                    isActive
                      ? 'bg-[#F1F6F4] text-[#174A3A] font-medium'
                      : 'text-[#202722] hover:bg-[#FAF9F6]'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
            {currentUser && (
              <div className="pt-2 mt-2 border-t border-[#E5E7E2] flex items-center justify-between px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-[#202722]">{currentUser.fullName}</p>
                  <p className="text-xs text-[#606B65]">{ROLE_LABELS[currentUser.role]}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A62C2B] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      <footer className="bg-white border-t border-[#E5E7E2] mt-16">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-12 gap-8 text-sm">
          <div className="md:col-span-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#174A3A] text-white flex items-center justify-center">
                <HeartHandshake className="w-4 h-4" />
              </div>
              <span className="font-semibold text-[#202722]">Quỹ Kết Nối Yêu Thương</span>
            </div>
            <p className="text-xs text-[#606B65] leading-relaxed max-w-md">
              Nền tảng kết nối nhà hảo tâm, tình nguyện viên và các hoàn cảnh cần hỗ trợ tại Việt Nam.
              Mọi khoản đóng góp và giải ngân đều được đối soát công khai theo từng chiến dịch.
            </p>
          </div>
          <div className="md:col-span-4 space-y-2">
            <p className="text-xs font-semibold text-[#202722]">Hoạt động</p>
            <ul className="space-y-1.5 text-xs text-[#606B65]">
              <li>
                <Link to="/campaigns" className="hover:text-[#174A3A] transition-colors">
                  Khám phá chiến dịch đang mở
                </Link>
              </li>
              <li>
                <Link to="/auth/signup" className="hover:text-[#174A3A] transition-colors">
                  Đăng ký đồng hành cùng cộng đồng
                </Link>
              </li>
              <li>
                <Link to="/auth/signin" className="hover:text-[#174A3A] transition-colors">
                  Đăng nhập tài khoản thành viên
                </Link>
              </li>
            </ul>
          </div>
          <div className="md:col-span-3 space-y-2">
            <p className="text-xs font-semibold text-[#202722]">Minh bạch &amp; Hỗ trợ</p>
            <p className="text-xs text-[#606B65]">Email: lienhe@ketnoiyeuthuong.vn</p>
            <p className="text-xs text-[#606B65] tabular-nums">Hotline: 1900 2026 (08:00 – 18:00)</p>
            <p className="text-xs text-[#606B65]">Hà Nội, Việt Nam</p>
          </div>
        </div>
        <div className="border-t border-[#E5E7E2] py-4">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#606B65]">
            <span>© 2026 Quỹ Kết Nối Yêu Thương. Bảo lưu mọi quyền.</span>
            <span>Cam kết 100% minh bạch sao kê theo từng chiến dịch.</span>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};
