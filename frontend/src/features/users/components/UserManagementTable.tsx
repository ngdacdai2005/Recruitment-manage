import React, { useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '@/types';
import { userApi } from '@/api';
import { Search, Mail, Lock, Unlock } from 'lucide-react';
import { Table, Column } from '@/components/ui/Table';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'ROLE_ADMIN', label: 'Admin' },
  { value: 'ROLE_HR', label: 'HR' },
  { value: 'ROLE_LEADER', label: 'Leader' },
  { value: 'ROLE_CANDIDATE', label: 'Ứng viên' },
];

export const UserManagementTable: React.FC = () => {
  const { currentUser, currentRole } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  const isAdmin = currentRole === 'ROLE_ADMIN' || currentRole === 'ROLE_SUPER_ADMIN';
  const canToggleActive = isAdmin || currentRole === 'ROLE_HR' || currentRole === 'ROLE_HR_MANAGER';

  const loadUsers = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    userApi
      .getAllUsers()
      .then((res) => {
        setUsers(res || []);
      })
      .catch((err) => {
        console.warn('Could not load users:', err);
        if (showSpinner) setUsers([]);
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadUsers(true);
  }, [loadUsers]);

  useRealtimeEvent(
    ['USER_UPDATED', 'EMPLOYEE_UPDATED', 'VISIBILITY_SYNC'],
    () => loadUsers(false)
  );

  const getRoleName = (u: User): string =>
    typeof (u as any).role === 'object' ? (u as any).role?.name : String(u.role || '');

  const handleRoleChange = async (userId: number, newRole: UserRole) => {
    try {
      const updated = await userApi.updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err: any) {
      alert(err?.message || 'Không thể cập nhật vai trò');
    }
  };

  const handleToggleActive = async (userId: number) => {
    try {
      const updated = await userApi.toggleUserActive(userId);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err: any) {
      alert(err?.message || 'Không thể thay đổi trạng thái tài khoản');
    }
  };

  const filtered = users.filter((u) => {
    const r = getRoleName(u);
    if (roleFilter !== 'ALL' && r !== roleFilter) return false;
    return (
      (u.fullName || '').toLowerCase().includes(keyword.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(keyword.toLowerCase())
    );
  });

  const columns: Column<User>[] = [
    {
      key: 'fullName',
      header: 'Người dùng',
      render: (u) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
            {(u.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-bold text-slate-900">{u.fullName || 'Người dùng'}</div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Mail className="w-3 h-3 text-slate-400" />
              {u.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Vai trò phân quyền',
      render: (u) => {
        const roleName = getRoleName(u) as UserRole;
        const isSelf = currentUser?.id === u.id;
        return isAdmin && !isSelf ? (
          <select
            value={roleName}
            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 focus:outline-none"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {roleName || 'N/A'}
          </span>
        );
      },
    },
    {
      key: 'id',
      header: 'Trạng thái',
      align: 'center',
      render: (u) => {
        const active = (u as any).isActive ?? (u as any).active ?? true;
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
              active
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-rose-500'}`}
            />
            {active ? 'Hoạt động' : 'Đã khóa'}
          </span>
        );
      },
    },
    {
      key: 'email',
      header: 'Thao tác',
      align: 'right',
      render: (u) => {
        const active = (u as any).isActive ?? (u as any).active ?? true;
        const targetRole = getRoleName(u);
        const isSelf = currentUser?.id === u.id;
        const targetIsAdmin = targetRole === 'ROLE_ADMIN' || targetRole === 'ROLE_SUPER_ADMIN';
        const allowed = canToggleActive && !isSelf && (isAdmin || !targetIsAdmin);
        if (!allowed) {
          return <span className="text-[11px] text-slate-400">—</span>;
        }
        return (
          <button
            type="button"
            onClick={() => handleToggleActive(u.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              active
                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
            }`}
          >
            {active ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            <span>{active ? 'Khóa' : 'Mở khóa'}</span>
          </button>
        );
      },
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Phân quyền & Tài khoản</h1>
        <p className="text-xs text-slate-500 mt-1">
          Quản lý tài khoản hệ thống, phân quyền vai trò (Admin / HR / Leader / Ứng viên) và trạng
          thái hoạt động
        </p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 w-full flex items-center bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
          <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên hoặc email người dùng..."
            className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
        >
          <option value="ALL">Tất cả vai trò</option>
          {ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Đang tải tài khoản...</div>
      ) : (
        <Table
          columns={columns}
          data={filtered}
          rowKey={(u) => u.id}
          emptyText="Không tìm thấy người dùng nào."
        />
      )}
    </div>
  );
};

export default UserManagementTable;
