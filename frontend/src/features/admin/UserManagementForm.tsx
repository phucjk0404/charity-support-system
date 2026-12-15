import React, { useMemo, useState } from 'react';
import { Search, Pencil, Lock, Unlock, AlertCircle, X } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Account, ROLE_LABELS, Role } from '../../types/domain';
import { StatusBadge } from '../../components/StatusBadge';
import { UserEditForm } from './UserEditForm';

/** UserManagementForm — Presentation Form (UC 2.13: Quản lý người dùng) */
export const UserManagementForm: React.FC = () => {
  const { currentUser, accounts, updateAccountInfo, toggleAccountLock } = useAppStore();
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [editing, setEditing] = useState<Account | null>(null);
  const [lockingTarget, setLockingTarget] = useState<Account | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockError, setLockError] = useState('');

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return accounts.filter((a) => {
      if (roleFilter !== 'ALL' && a.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q && !`${a.fullName} ${a.username} ${a.email} ${a.phoneNumber}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [accounts, keyword, roleFilter, statusFilter]);

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold mb-1.5">
          UserManagementForm — UC 2.13
        </span>
        <h1 className="font-heading text-2xl font-bold text-primary-900">Quản lý tài khoản người dùng</h1>
      </div>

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
              {filtered.length === 0 ? (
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
                        <p className="text-xs font-mono text-slate-500">
                          @{acc.username} • v{acc.version}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>{acc.email}</p>
                        <p className="text-slate-500">{acc.phoneNumber}</p>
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
                          onClick={() => setEditing(acc)}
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
                              toggleAccountLock(acc.accountId);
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

      {editing && (
        <UserEditForm
          account={editing}
          isSelf={currentUser?.accountId === editing.accountId}
          onSave={(patch) => updateAccountInfo(editing.accountId, patch)}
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
                aria-label="Đóng"
                className="p-1 text-red-500 hover:text-red-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!lockReason.trim()) {
                  setLockError('Vui lòng nhập lý do khóa tài khoản (bắt buộc theo AS01 Mục 3.13).');
                  return;
                }
                toggleAccountLock(lockingTarget.accountId, lockReason.trim());
                setLockingTarget(null);
                setLockReason('');
                setLockError('');
              }}
              className="p-6 space-y-4"
            >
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
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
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
