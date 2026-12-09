import React, { useMemo, useState } from 'react';
import { Search, Pencil, Lock, Unlock } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { Account, ROLE_LABELS, Role } from '../../types/domain';
import { StatusBadge } from '../../components/StatusBadge';
import { UserEditForm } from './UserEditForm';

/** UserManagementForm — Presentation Form (UC 2.13: Quản lý người dùng) */
export const UserManagementForm: React.FC = () => {
  const { accounts, updateAccountInfo, toggleAccountLock } = useAppStore();
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [editing, setEditing] = useState<Account | null>(null);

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
              {filtered.map((acc) => (
                <tr key={acc.accountId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900">{acc.fullName}</p>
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
                      onClick={() =>
                        toggleAccountLock(
                          acc.accountId,
                          acc.status === 'LOCKED' ? undefined : 'Khóa bởi Quản trị viên theo yêu cầu kiểm tra'
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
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
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <UserEditForm
          account={editing}
          onSave={(patch) => updateAccountInfo(editing.accountId, patch)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
};
