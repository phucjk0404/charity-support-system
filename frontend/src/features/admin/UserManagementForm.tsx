import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Pencil,
  Lock,
  Unlock,
  AlertCircle,
  X,
  Eye,
  RefreshCw,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Account, ROLE_LABELS, Role } from '../../types/domain';
import { StatusBadge } from '../../components/StatusBadge';
import { UserEditForm } from './UserEditForm';
import {
  adminApi,
  extractAdminApiError,
  hasRealAdminJwt,
  isAdminBackendUnreachable,
} from '../../api/admin.api';

/** UserManagementForm — Presentation Form (UC 2.13: Quản lý người dùng) */
export const UserManagementForm: React.FC = () => {
  const { currentUser, accounts: demoAccounts, updateAccountInfo, toggleAccountLock } = useAppStore();
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [apiAccounts, setApiAccounts] = useState<Account[] | null>(null);
  const [usingRealApi, setUsingRealApi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [pageNotice, setPageNotice] = useState('');

  const [viewingDetail, setViewingDetail] = useState<Account | null>(null);
  const [editing, setEditing] = useState<Account | null>(null);
  const [lockingTarget, setLockingTarget] = useState<Account | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockError, setLockError] = useState('');
  const [lockSubmitting, setLockSubmitting] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!hasRealAdminJwt()) {
      setUsingRealApi(false);
      setApiAccounts(null);
      return;
    }
    setLoading(true);
    setPageError('');
    try {
      const res = await adminApi.listUsers({
        keyword: keyword.trim() || undefined,
        role: roleFilter,
        status: statusFilter,
      });
      if (res.success && Array.isArray(res.data)) {
        setApiAccounts(res.data);
        setUsingRealApi(true);
      }
    } catch (err) {
      if (isAdminBackendUnreachable(err)) {
        setUsingRealApi(false);
        setApiAccounts(null);
      } else {
        setPageError(extractAdminApiError(err, 'Không thể tải danh sách người dùng từ máy chủ.'));
      }
    } finally {
      setLoading(false);
    }
  }, [keyword, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAccounts();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadAccounts]);

  const filtered = useMemo(() => {
    if (usingRealApi && apiAccounts) {
      return apiAccounts;
    }
    const q = keyword.trim().toLowerCase();
    return demoAccounts.filter((a) => {
      if (roleFilter !== 'ALL' && a.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        q &&
        !`${a.fullName} ${a.username} ${a.email} ${a.phoneNumber || ''}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [usingRealApi, apiAccounts, demoAccounts, keyword, roleFilter, statusFilter]);

  const handleOpenDetail = async (acc: Account) => {
    if (!usingRealApi) {
      setViewingDetail(acc);
      return;
    }
    try {
      const res = await adminApi.getUserDetail(acc.accountId);
      setViewingDetail(res.data || acc);
    } catch {
      setViewingDetail(acc);
    }
  };

  const handleOpenEdit = async (acc: Account) => {
    if (!usingRealApi) {
      setEditing(acc);
      return;
    }
    try {
      const res = await adminApi.getUserDetail(acc.accountId);
      setEditing(res.data || acc);
    } catch {
      setEditing(acc);
    }
  };

  const handleSaveEdit = async (accountId: string, patch: Partial<Account>) => {
    setPageNotice('');
    setPageError('');
    if (!usingRealApi) {
      updateAccountInfo(accountId, patch);
      setPageNotice('Đã cập nhật thông tin tài khoản (chế độ Demo).');
      return;
    }
    const res = await adminApi.updateUser(accountId, {
      fullName: patch.fullName,
      email: patch.email,
      phoneNumber: patch.phoneNumber,
      role: patch.role,
      version: patch.version,
      skills: patch.skills,
      availability: patch.availability,
      address: patch.address,
      circumstanceSummary: patch.circumstanceSummary,
    });
    if (res.data) {
      setApiAccounts((prev) =>
        prev ? prev.map((item) => (item.accountId === accountId ? res.data! : item)) : prev
      );
    }
    setPageNotice(res.message || 'Cập nhật tài khoản thành công.');
  };

  const handleUnlock = async (acc: Account) => {
    setPageNotice('');
    setPageError('');
    if (!usingRealApi) {
      toggleAccountLock(acc.accountId);
      setPageNotice(`Đã mở khóa tài khoản @${acc.username}.`);
      return;
    }
    try {
      const res = await adminApi.toggleUserLock(acc.accountId, undefined, acc.version);
      if (res.data) {
        setApiAccounts((prev) =>
          prev ? prev.map((item) => (item.accountId === acc.accountId ? res.data! : item)) : prev
        );
      }
      setPageNotice(res.message || `Đã mở khóa tài khoản @${acc.username}.`);
    } catch (err) {
      setPageError(extractAdminApiError(err, 'Không thể mở khóa tài khoản.'));
    }
  };

  const handleConfirmLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockingTarget) return;
    if (!lockReason.trim()) {
      setLockError('Vui lòng nhập lý do khóa tài khoản (bắt buộc theo AS01 Mục 3.13).');
      return;
    }
    setLockError('');
    setPageNotice('');
    setPageError('');

    if (!usingRealApi) {
      toggleAccountLock(lockingTarget.accountId, lockReason.trim());
      setPageNotice(`Đã khóa tài khoản @${lockingTarget.username}.`);
      setLockingTarget(null);
      setLockReason('');
      return;
    }

    setLockSubmitting(true);
    try {
      const res = await adminApi.toggleUserLock(
        lockingTarget.accountId,
        lockReason.trim(),
        lockingTarget.version
      );
      if (res.data) {
        setApiAccounts((prev) =>
          prev
            ? prev.map((item) => (item.accountId === lockingTarget.accountId ? res.data! : item))
            : prev
        );
      }
      setPageNotice(res.message || `Đã khóa tài khoản @${lockingTarget.username}.`);
      setLockingTarget(null);
      setLockReason('');
    } catch (err) {
      setLockError(extractAdminApiError(err, 'Không thể khóa tài khoản. Vui lòng tải lại và thử lại.'));
    } finally {
      setLockSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
            UserManagementForm — UC 2.13
          </span>
          <h1 className="font-heading text-2xl font-bold text-primary-900">
            Quản lý tài khoản người dùng
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              usingRealApi
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {usingRealApi ? 'API thật (Optimistic Lock @Version)' : 'Chế độ Demo cục bộ'}
          </span>
          {usingRealApi && (
            <button
              type="button"
              onClick={() => void loadAccounts()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          )}
        </div>
      </div>

      {pageNotice && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="underline font-semibold cursor-pointer"
          >
            Tải lại
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên, username, email, SĐT..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">Tất cả vai trò</option>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="LOCKED">Đã khóa</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Người dùng</th>
                <th className="py-3.5 px-4">Liên hệ</th>
                <th className="py-3.5 px-4">Vai trò</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang tải danh sách tài khoản...
                    </span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    Không tìm thấy tài khoản người dùng nào phù hợp với điều kiện lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const isSelf = currentUser?.accountId === acc.accountId;
                  return (
                    <tr key={acc.accountId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {acc.fullName}{' '}
                          {isSelf && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-primary-50 text-primary-700 text-[10px] font-semibold">
                              Đang đăng nhập
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-mono text-slate-500 tabular-nums">
                          @{acc.username} • v{acc.version}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>{acc.email}</p>
                        <p className="text-slate-500 tabular-nums">{acc.phoneNumber || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                          {ROLE_LABELS[acc.role]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={acc.status} />
                        {acc.lockReason && (
                          <p className="text-[11px] text-red-600 mt-1 max-w-xs">{acc.lockReason}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenEdit(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-primary-50 hover:text-primary-700 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={isSelf && acc.status !== 'LOCKED'}
                          title={
                            isSelf && acc.status !== 'LOCKED'
                              ? 'Không thể tự khóa tài khoản Quản trị viên đang đăng nhập'
                              : undefined
                          }
                          onClick={() => {
                            if (acc.status === 'LOCKED') {
                              void handleUnlock(acc);
                            } else {
                              setLockingTarget(acc);
                              setLockReason('');
                              setLockError('');
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            acc.status === 'LOCKED'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-red-50 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          {acc.status === 'LOCKED' ? (
                            <>
                              <Unlock className="w-3.5 h-3.5" /> Mở khóa
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" /> Khóa
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {viewingDetail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-primary-700">UC 2.13 — Hồ sơ tài khoản</p>
                <h2 className="font-heading text-base font-bold text-slate-900">
                  {viewingDetail.fullName} (@{viewingDetail.username})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Mã tài khoản</p>
                  <p className="font-mono font-semibold text-slate-800">{viewingDetail.accountId}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phiên bản (@Version)</p>
                  <p className="font-mono font-semibold text-slate-800 tabular-nums">
                    v{viewingDetail.version}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Vai trò</p>
                  <p className="font-semibold text-slate-800">{ROLE_LABELS[viewingDetail.role]}</p>
                </div>
                <div>
                  <p className="text-slate-500">Trạng thái</p>
                  <StatusBadge status={viewingDetail.status} />
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">Email</p>
                  <p className="font-semibold text-slate-800">{viewingDetail.email}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">Số điện thoại</p>
                  <p className="font-semibold text-slate-800 tabular-nums">
                    {viewingDetail.phoneNumber || 'Chưa cập nhật'}
                  </p>
                </div>
              </div>

              {viewingDetail.role === 'VOLUNTEER' && (
                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <p className="font-semibold text-primary-800 uppercase">Hồ sơ Tình nguyện viên</p>
                  <p>
                    <span className="text-slate-500">Kỹ năng:</span>{' '}
                    <span className="font-medium text-slate-800">
                      {viewingDetail.skills || 'Chưa cập nhật'}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-500">Thời gian rảnh:</span>{' '}
                    <span className="font-medium text-slate-800">
                      {viewingDetail.availability || 'Chưa cập nhật'}
                    </span>
                  </p>
                </div>
              )}

              {viewingDetail.role === 'BENEFICIARY' && (
                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <p className="font-semibold text-primary-800 uppercase">Hồ sơ Người thụ hưởng</p>
                  <p>
                    <span className="text-slate-500">Địa chỉ:</span>{' '}
                    <span className="font-medium text-slate-800">
                      {viewingDetail.address || 'Chưa cập nhật'}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-500">Hoàn cảnh:</span>{' '}
                    <span className="font-medium text-slate-800">
                      {viewingDetail.circumstanceSummary || 'Chưa cập nhật'}
                    </span>
                  </p>
                </div>
              )}

              {viewingDetail.lockReason && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  <p className="font-semibold mb-0.5">Lý do khóa:</p>
                  <p>{viewingDetail.lockReason}</p>
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingDetail(null)}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <UserEditForm
          account={editing}
          isSelf={currentUser?.accountId === editing.accountId}
          onSave={(patch) => handleSaveEdit(editing.accountId, patch)}
          onClose={() => setEditing(null)}
        />
      )}

      {lockingTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lock-user-title"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-red-700">UC 2.13 — Khóa tài khoản người dùng</p>
                <h2 id="lock-user-title" className="font-heading text-base font-bold text-red-900">
                  Khóa tài khoản @{lockingTarget.username}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLockingTarget(null)}
                disabled={lockSubmitting}
                aria-label="Đóng"
                className="p-1 text-red-500 hover:text-red-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmLock} className="p-6 space-y-4">
              {lockError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{lockError}</span>
                </div>
              )}
              <div>
                <label htmlFor="lock-reason-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lý do khóa tài khoản *
                </label>
                <textarea
                  id="lock-reason-input"
                  rows={3}
                  value={lockReason}
                  onChange={(e) => {
                    setLockReason(e.target.value);
                    if (lockError) setLockError('');
                  }}
                  placeholder="Nhập lý do cụ thể (VD: Vi phạm quy định cộng đồng, nghi ngờ gian lận)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLockingTarget(null)}
                  disabled={lockSubmitting}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={lockSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {lockSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  Xác nhận khóa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
