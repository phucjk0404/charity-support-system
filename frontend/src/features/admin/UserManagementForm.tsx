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
        setPageError(extractAdminApiError(err, 'Không thể tải danh sách người dùng.'));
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
      setPageNotice('Đã cập nhật thông tin tài khoản.');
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
      setLockError('Vui lòng nhập lý do khóa tài khoản.');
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#202722]">
            Quản lý người dùng
          </h1>
          <p className="text-sm text-[#606B65] mt-1">
            Tra cứu tài khoản, phân vai trò và kiểm soát trạng thái hoạt động trên hệ thống.
          </p>
        </div>
        {usingRealApi && (
          <button
            type="button"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        )}
      </div>

      {pageNotice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#EDF6F1] border border-[#CBE3D6] text-xs text-[#1E6F4E] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            aria-label="Đóng thông báo"
            className="text-[#1E6F4E] hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="underline font-medium cursor-pointer"
          >
            Tải lại
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-[#606B65] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo họ tên, tên đăng nhập, email hoặc SĐT..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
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
            className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] bg-white text-sm text-[#202722] focus:outline-none focus:border-[#174A3A]"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="LOCKED">Đã khóa</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[#E5E7E2] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#E5E7E2] text-xs font-medium text-[#606B65]">
                <th className="py-3 px-4">Người dùng</th>
                <th className="py-3 px-4">Liên hệ</th>
                <th className="py-3 px-4">Vai trò</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2]">
              {loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[#606B65]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#174A3A]" />
                      Đang tải danh sách tài khoản...
                    </span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[#606B65]">
                    Không tìm thấy tài khoản người dùng nào phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const isSelf = currentUser?.accountId === acc.accountId;
                  return (
                    <tr key={acc.accountId} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#202722]">
                          {acc.fullName}{' '}
                          {isSelf && (
                            <span className="ml-1.5 px-2 py-0.5 rounded-md bg-[#EDF4F1] text-[#174A3A] text-[11px] font-medium">
                              Bạn
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-mono text-[#606B65] mt-0.5">@{acc.username}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#606B65]">
                        <p className="text-[#202722]">{acc.email}</p>
                        <p className="tabular-nums mt-0.5">{acc.phoneNumber || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-md bg-[#F3F2EC] text-[#202722] text-xs font-medium">
                          {ROLE_LABELS[acc.role]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={acc.status} />
                        {acc.lockReason && (
                          <p className="text-xs text-[#A62C2B] mt-1 max-w-xs">{acc.lockReason}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#FAF9F6] text-xs font-medium text-[#202722] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenEdit(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7E2] bg-white hover:bg-[#EDF4F1] hover:text-[#174A3A] text-xs font-medium text-[#202722] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={isSelf && acc.status !== 'LOCKED'}
                          title={
                            isSelf && acc.status !== 'LOCKED'
                              ? 'Không thể tự khóa tài khoản đang đăng nhập'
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
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border ${
                            acc.status === 'LOCKED'
                              ? 'bg-[#EDF6F1] border-[#CBE3D6] text-[#1E6F4E] hover:bg-[#DDF0E6]'
                              : 'bg-[#FBF1F1] border-[#E8C8C8] text-[#A62C2B] hover:bg-[#F5E0E0]'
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
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#606B65]">Hồ sơ tài khoản</p>
                <h2 className="font-editorial text-lg font-semibold text-[#202722]">
                  {viewingDetail.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingDetail(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-[#606B65]">Mã tài khoản</dt>
                  <dd className="font-mono font-medium text-[#202722] mt-0.5">{viewingDetail.accountId}</dd>
                </div>
                <div>
                  <dt className="text-[#606B65]">Tên đăng nhập</dt>
                  <dd className="font-mono font-medium text-[#202722] mt-0.5">@{viewingDetail.username}</dd>
                </div>
                <div>
                  <dt className="text-[#606B65]">Vai trò</dt>
                  <dd className="font-medium text-[#202722] mt-0.5">{ROLE_LABELS[viewingDetail.role]}</dd>
                </div>
                <div>
                  <dt className="text-[#606B65]">Trạng thái</dt>
                  <dd className="mt-0.5">
                    <StatusBadge status={viewingDetail.status} />
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#606B65]">Email</dt>
                  <dd className="font-medium text-[#202722] mt-0.5">{viewingDetail.email}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#606B65]">Số điện thoại</dt>
                  <dd className="font-medium text-[#202722] tabular-nums mt-0.5">
                    {viewingDetail.phoneNumber || 'Chưa cập nhật'}
                  </dd>
                </div>
              </dl>

              {viewingDetail.role === 'VOLUNTEER' && (
                <div className="pt-3 border-t border-[#E5E7E2] space-y-1.5">
                  <p className="font-medium text-[#174A3A]">Thông tin Tình nguyện viên</p>
                  <p>
                    <span className="text-[#606B65]">Kỹ năng:</span>{' '}
                    <span className="text-[#202722]">{viewingDetail.skills || 'Chưa cập nhật'}</span>
                  </p>
                  <p>
                    <span className="text-[#606B65]">Thời gian rảnh:</span>{' '}
                    <span className="text-[#202722]">{viewingDetail.availability || 'Chưa cập nhật'}</span>
                  </p>
                </div>
              )}

              {viewingDetail.role === 'BENEFICIARY' && (
                <div className="pt-3 border-t border-[#E5E7E2] space-y-1.5">
                  <p className="font-medium text-[#174A3A]">Thông tin Người thụ hưởng</p>
                  <p>
                    <span className="text-[#606B65]">Địa chỉ:</span>{' '}
                    <span className="text-[#202722]">{viewingDetail.address || 'Chưa cập nhật'}</span>
                  </p>
                  <p>
                    <span className="text-[#606B65]">Hoàn cảnh:</span>{' '}
                    <span className="text-[#202722]">{viewingDetail.circumstanceSummary || 'Chưa cập nhật'}</span>
                  </p>
                </div>
              )}

              {viewingDetail.lockReason && (
                <div className="p-3 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-[#A62C2B]">
                  <p className="font-medium mb-0.5">Lý do khóa:</p>
                  <p>{viewingDetail.lockReason}</p>
                </div>
              )}
            </div>
            <div className="px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E7E2] flex justify-end">
              <button
                type="button"
                onClick={() => setViewingDetail(null)}
                className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#10382C] text-white text-xs font-medium cursor-pointer"
              >
                Đóng
              </button>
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
          className="fixed inset-0 z-50 bg-[#202722]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lock-user-title"
        >
          <div className="bg-white rounded-xl max-w-md w-full shadow-lg border border-[#E5E7E2] overflow-hidden">
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#A62C2B] font-medium">Khóa tài khoản người dùng</p>
                <h2 id="lock-user-title" className="font-editorial text-lg font-semibold text-[#202722]">
                  @{lockingTarget.username}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLockingTarget(null)}
                disabled={lockSubmitting}
                aria-label="Đóng"
                className="p-1.5 rounded-md text-[#606B65] hover:bg-[#ECEEE9] hover:text-[#202722] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmLock} className="p-6 space-y-4">
              {lockError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FBF1F1] border border-[#E8C8C8] text-xs text-[#A62C2B] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{lockError}</span>
                </div>
              )}
              <div>
                <label htmlFor="lock-reason-input" className="block text-xs font-medium text-[#202722] mb-1.5">
                  Lý do khóa tài khoản <span className="text-[#A62C2B]">*</span>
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
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7E2] text-sm text-[#202722] focus:outline-none focus:border-[#A62C2B]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7E2]">
                <button
                  type="button"
                  onClick={() => setLockingTarget(null)}
                  disabled={lockSubmitting}
                  className="px-4 py-2 rounded-lg border border-[#E5E7E2] bg-white text-xs font-medium text-[#202722] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={lockSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#A62C2B] hover:bg-[#8C2322] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  {lockSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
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
