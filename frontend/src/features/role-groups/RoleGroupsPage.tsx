import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import { PermissionItem, PermissionModuleItem, RoleGroup } from '@/types';
import { roleGroupApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

type ActiveTab = 'ROLE_PERMISSIONS' | 'PERMISSIONS' | 'MODULES';

const MODULE_COLOR_CLASSES: Record<string, { bg: string; text: string; pill: string }> = {
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', pill: 'bg-indigo-50 text-indigo-700' },
  blue: { bg: 'bg-blue-50', text: 'text-blue-600', pill: 'bg-blue-50 text-blue-700' },
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-600', pill: 'bg-cyan-50 text-cyan-700' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-600', pill: 'bg-teal-50 text-teal-700' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-600', pill: 'bg-purple-50 text-purple-700' },
  violet: { bg: 'bg-violet-50', text: 'text-violet-600', pill: 'bg-violet-50 text-violet-700' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-600', pill: 'bg-amber-50 text-amber-700' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', pill: 'bg-emerald-50 text-emerald-700' },
  sky: { bg: 'bg-sky-50', text: 'text-sky-600', pill: 'bg-sky-50 text-sky-700' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-600', pill: 'bg-orange-50 text-orange-700' },
  slate: { bg: 'bg-slate-100', text: 'text-slate-700', pill: 'bg-slate-100 text-slate-700' },
  rose: { bg: 'bg-rose-50', text: 'text-rose-600', pill: 'bg-rose-50 text-rose-700' },
  pink: { bg: 'bg-pink-50', text: 'text-pink-600', pill: 'bg-pink-50 text-pink-700' },
};

const ModuleSelectAllCheckbox: React.FC<{
  checked: boolean;
  indeterminate: boolean;
  disabled?: boolean;
  onChange: () => void;
}> = ({ checked, indeterminate, disabled, onChange }) => {
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
    />
  );
};

export const RoleGroupsPage: React.FC = () => {
  const { hasPermission, refreshCurrentUser } = useAuth();

  const canCreateRoleGroup = hasPermission('role_group:create');
  const canUpdateRoleGroup = hasPermission('role_group:update');
  const canDeleteRoleGroup = hasPermission('role_group:delete');
  const canCreatePerm = hasPermission('permission:create');
  const canUpdatePerm = hasPermission('permission:update');
  const canDeletePerm = hasPermission('permission:delete');
  const canSyncPerm = hasPermission('permission:sync');
  const canManageModule = hasPermission('permission_module:manage');

  const [activeTab, setActiveTab] = useState<ActiveTab>('ROLE_PERMISSIONS');
  const [loading, setLoading] = useState(true);
  const [roleGroups, setRoleGroups] = useState<RoleGroup[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [modules, setModules] = useState<PermissionModuleItem[]>([]);

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [checkedPermIds, setCheckedPermIds] = useState<Set<number>>(new Set());
  const [savingRolePerms, setSavingRolePerms] = useState(false);
  const [syncingPerms, setSyncingPerms] = useState(false);

  // Search filters
  const [roleSearch, setRoleSearch] = useState('');
  const [permSearch, setPermSearch] = useState('');
  const [moduleSearch, setModuleSearch] = useState('');

  // Banner feedback
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleGroup | null>(null);
  const [roleForm, setRoleForm] = useState({
    code: '',
    displayName: '',
    portalType: 'ADMIN' as 'ADMIN' | 'CANDIDATE',
    description: '',
  });

  const [permModalOpen, setPermModalOpen] = useState(false);
  const [editingPerm, setEditingPerm] = useState<PermissionItem | null>(null);
  const [permForm, setPermForm] = useState({
    moduleId: 0,
    code: '',
    nameVi: '',
    nameEn: '',
    description: '',
  });

  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<PermissionModuleItem | null>(null);
  const [moduleForm, setModuleForm] = useState({
    code: '',
    nameVi: '',
    nameEn: '',
    color: 'indigo',
  });

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadAll = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [rgList, permList, modList] = await Promise.all([
        roleGroupApi.getAllRoleGroups(),
        roleGroupApi.getAllPermissions(),
        roleGroupApi.getAllModules(),
      ]);
      setRoleGroups(rgList || []);
      setPermissions(permList || []);
      setModules(modList || []);

      if (rgList && rgList.length > 0) {
        setSelectedRoleId((prev) => {
          const exists = prev != null && rgList.some((r) => r.id === prev);
          return exists ? prev : rgList[0].id;
        });
      }
    } catch (err: any) {
      notify('error', err?.message || 'Không thể tải dữ liệu phân quyền');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(true);
  }, [loadAll]);

  useRealtimeEvent(['ROLE_PERMISSIONS_UPDATED', 'USER_UPDATED'], () => {
    void loadAll(false);
  });

  const selectedRole = useMemo(
    () => roleGroups.find((r) => r.id === selectedRoleId) || null,
    [roleGroups, selectedRoleId]
  );

  // Sync local checkboxes whenever selected role changes
  useEffect(() => {
    if (selectedRole) {
      setCheckedPermIds(new Set(selectedRole.permissionIds || []));
    } else {
      setCheckedPermIds(new Set());
    }
  }, [selectedRole]);

  const isDirty = useMemo(() => {
    if (!selectedRole) return false;
    const saved = new Set(selectedRole.permissionIds || []);
    if (saved.size !== checkedPermIds.size) return true;
    for (const id of checkedPermIds) {
      if (!saved.has(id)) return true;
    }
    return false;
  }, [selectedRole, checkedPermIds]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roleGroups;
    return roleGroups.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.displayName.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q)
    );
  }, [roleGroups, roleSearch]);

  // Group permissions by module for Tab 1 & Tab 2
  const permissionsByModule = useMemo(() => {
    const map = new Map<number, { module: PermissionModuleItem; items: PermissionItem[] }>();
    for (const mod of modules) {
      map.set(mod.id, { module: mod, items: [] });
    }
    for (const p of permissions) {
      const group = map.get(p.moduleId);
      if (group) {
        group.items.push(p);
      }
    }
    return Array.from(map.values());
  }, [modules, permissions]);

  const filteredPermGroups = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    return permissionsByModule
      .map((g) => ({
        ...g,
        items: q
          ? g.items.filter(
              (p) =>
                p.code.toLowerCase().includes(q) ||
                p.nameVi.toLowerCase().includes(q) ||
                p.nameEn.toLowerCase().includes(q) ||
                g.module.nameVi.toLowerCase().includes(q)
            )
          : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [permissionsByModule, permSearch]);

  const filteredModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.code.toLowerCase().includes(q) ||
        m.nameVi.toLowerCase().includes(q) ||
        m.nameEn.toLowerCase().includes(q)
    );
  }, [modules, moduleSearch]);

  // Tab 1 handlers
  const togglePermission = (permId: number) => {
    if (!canUpdateRoleGroup) return;
    setCheckedPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const toggleModulePermissions = (items: PermissionItem[]) => {
    if (!canUpdateRoleGroup || items.length === 0) return;
    setCheckedPermIds((prev) => {
      const next = new Set(prev);
      const allChecked = items.every((p) => next.has(p.id));
      if (allChecked) {
        items.forEach((p) => next.delete(p.id));
      } else {
        items.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRole) return;
    setSavingRolePerms(true);
    try {
      const updated = await roleGroupApi.updateRolePermissions(
        selectedRole.id,
        Array.from(checkedPermIds)
      );
      setRoleGroups((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      await refreshCurrentUser();
      notify('success', `Đã lưu phân quyền cho nhóm ${updated.code} - ${updated.displayName}`);
    } catch (err: any) {
      notify('error', err?.message || 'Không thể lưu thay đổi quyền');
    } finally {
      setSavingRolePerms(false);
    }
  };

  // Role Group CRUD handlers
  const openCreateRoleModal = () => {
    const nextNum = roleGroups.length + 1;
    setEditingRole(null);
    setRoleForm({
      code: `NQ${String(nextNum).padStart(2, '0')}`,
      displayName: '',
      portalType: 'ADMIN',
      description: '',
    });
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (rg: RoleGroup, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingRole(rg);
    setRoleForm({
      code: rg.code,
      displayName: rg.displayName,
      portalType: rg.portalType || 'ADMIN',
      description: rg.description || '',
    });
    setRoleModalOpen(true);
  };

  const handleSubmitRoleGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRole) {
        const updated = await roleGroupApi.updateRoleGroup(editingRole.id, roleForm);
        setRoleGroups((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        notify('success', 'Đã cập nhật nhóm quyền');
      } else {
        const created = await roleGroupApi.createRoleGroup(roleForm);
        setRoleGroups((prev) => [...prev, created]);
        setSelectedRoleId(created.id);
        notify('success', `Đã tạo nhóm quyền mới ${created.code} - ${created.displayName}`);
      }
      setRoleModalOpen(false);
    } catch (err: any) {
      notify('error', err?.message || 'Không thể lưu nhóm quyền');
    }
  };

  const handleDeleteRoleGroup = async (rg: RoleGroup, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Xóa nhóm quyền "${rg.code} - ${rg.displayName}"?`)) return;
    try {
      await roleGroupApi.deleteRoleGroup(rg.id);
      setRoleGroups((prev) => {
        const next = prev.filter((r) => r.id !== rg.id);
        if (selectedRoleId === rg.id) {
          setSelectedRoleId(next[0]?.id ?? null);
        }
        return next;
      });
      notify('success', 'Đã xóa nhóm quyền');
    } catch (err: any) {
      notify('error', err?.message || 'Không thể xóa nhóm quyền');
    }
  };

  // Permission CRUD & Sync handlers (Tab 2)
  const handleSyncPermissions = async () => {
    setSyncingPerms(true);
    try {
      const res = await roleGroupApi.syncPermissions();
      await loadAll(false);
      await refreshCurrentUser();
      notify(
        'success',
        `Đồng bộ thành công: +${res.modulesAdded} module, +${res.permissionsAdded} quyền mới (Tổng ${res.totalPermissions} quyền)`
      );
    } catch (err: any) {
      notify('error', err?.message || 'Đồng bộ quyền thất bại');
    } finally {
      setSyncingPerms(false);
    }
  };

  const openCreatePermModal = () => {
    setEditingPerm(null);
    setPermForm({
      moduleId: modules[0]?.id || 0,
      code: '',
      nameVi: '',
      nameEn: '',
      description: '',
    });
    setPermModalOpen(true);
  };

  const openEditPermModal = (p: PermissionItem) => {
    setEditingPerm(p);
    setPermForm({
      moduleId: p.moduleId,
      code: p.code,
      nameVi: p.nameVi,
      nameEn: p.nameEn,
      description: p.description || '',
    });
    setPermModalOpen(true);
  };

  const handleSubmitPermission = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPerm) {
        await roleGroupApi.updatePermission(editingPerm.id, permForm);
        notify('success', 'Đã cập nhật quyền');
      } else {
        await roleGroupApi.createPermission(permForm);
        notify('success', 'Đã thêm quyền mới');
      }
      setPermModalOpen(false);
      await loadAll(false);
    } catch (err: any) {
      notify('error', err?.message || 'Không thể lưu quyền');
    }
  };

  const handleDeletePermission = async (p: PermissionItem) => {
    if (!window.confirm(`Xóa quyền "${p.code}" (${p.nameVi})?`)) return;
    try {
      await roleGroupApi.deletePermission(p.id);
      await loadAll(false);
      notify('success', 'Đã xóa quyền');
    } catch (err: any) {
      notify('error', err?.message || 'Không thể xóa quyền');
    }
  };

  // Module CRUD handlers (Tab 3)
  const openCreateModuleModal = () => {
    setEditingModule(null);
    setModuleForm({ code: '', nameVi: '', nameEn: '', color: 'indigo' });
    setModuleModalOpen(true);
  };

  const openEditModuleModal = (m: PermissionModuleItem) => {
    setEditingModule(m);
    setModuleForm({
      code: m.code,
      nameVi: m.nameVi,
      nameEn: m.nameEn,
      color: m.color || 'indigo',
    });
    setModuleModalOpen(true);
  };

  const handleSubmitModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingModule) {
        await roleGroupApi.updateModule(editingModule.id, moduleForm);
        notify('success', 'Đã cập nhật nhóm quyền (module)');
      } else {
        await roleGroupApi.createModule(moduleForm);
        notify('success', 'Đã thêm nhóm quyền (module) mới');
      }
      setModuleModalOpen(false);
      await loadAll(false);
    } catch (err: any) {
      notify('error', err?.message || 'Không thể lưu module');
    }
  };

  const handleDeleteModule = async (m: PermissionModuleItem) => {
    if (!window.confirm(`Xóa module "${m.nameVi}"?`)) return;
    try {
      await roleGroupApi.deleteModule(m.id);
      await loadAll(false);
      notify('success', 'Đã xóa nhóm quyền (module)');
    } catch (err: any) {
      notify('error', err?.message || 'Không thể xóa module');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Top Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Nhóm quyền</h1>
          </div>
        </div>
        <div className="text-xs text-slate-500">
          Tổng số: <span className="font-bold text-slate-900">{roleGroups.length}</span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 text-center text-xs text-slate-400">
          Đang tải cấu hình phân quyền mềm...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT PANEL: Danh sách Nhóm quyền */}
          <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                placeholder="Nhập mã, tên nhóm quyền"
                className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
              />
            </div>

            {canCreateRoleGroup && (
              <button
                type="button"
                onClick={openCreateRoleModal}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm mới</span>
              </button>
            )}

            <div className="space-y-1.5 pt-1 max-h-[68vh] overflow-y-auto pr-0.5">
              {filteredRoles.map((rg) => {
                const isSelected = rg.id === selectedRoleId;
                return (
                  <div
                    key={rg.id}
                    onClick={() => setSelectedRoleId(rg.id)}
                    className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-50/80 border-blue-200 text-blue-900 shadow-2xs'
                        : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          isSelected ? 'text-blue-600' : 'text-slate-400'
                        }`}
                      >
                        {rg.code}
                      </span>
                      <span className="text-xs font-bold truncate">{rg.displayName}</span>
                      {rg.portalType === 'CANDIDATE' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-pink-50 text-pink-700 border border-pink-200 font-semibold shrink-0">
                          Ứng viên
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canUpdateRoleGroup && (
                        <button
                          type="button"
                          onClick={(e) => openEditRoleModal(rg, e)}
                          title="Sửa nhóm quyền"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white text-slate-400 hover:text-blue-600 transition-opacity"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDeleteRoleGroup && !rg.isSystem && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteRoleGroup(rg, e)}
                          title="Xóa nhóm quyền"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white text-slate-400 hover:text-rose-600 transition-opacity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                        <Users className="w-3 h-3" />
                        {rg.userCount}
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredRoles.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  Không tìm thấy nhóm quyền phù hợp
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: 3 Tabs */}
          <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            {/* Tab Navigation */}
            <div className="grid grid-cols-3 border-b border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('ROLE_PERMISSIONS')}
                className={`py-3.5 px-3 text-center border-b-2 transition-colors ${
                  activeTab === 'ROLE_PERMISSIONS'
                    ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                Thông tin quyền thuộc nhóm
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('PERMISSIONS')}
                className={`py-3.5 px-3 text-center border-b-2 transition-colors ${
                  activeTab === 'PERMISSIONS'
                    ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                Quản lý quyền
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('MODULES')}
                className={`py-3.5 px-3 text-center border-b-2 transition-colors ${
                  activeTab === 'MODULES'
                    ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                Quản lý nhóm quyền
              </button>
            </div>

            {/* TAB 1: Thông tin quyền thuộc nhóm */}
            {activeTab === 'ROLE_PERMISSIONS' && (
              <div className="p-5 space-y-4">
                {selectedRole ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-extrabold text-slate-900">
                          Thông tin quyền thuộc nhóm: {selectedRole.code} - {selectedRole.displayName}
                        </h2>
                        {selectedRole.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{selectedRole.description}</p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {selectedRole.userCount} người dùng
                      </span>
                    </div>

                    {canUpdateRoleGroup && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={savingRolePerms}
                          onClick={handleSaveRolePermissions}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition-colors shadow-xs"
                        >
                          {savingRolePerms ? 'Đang lưu...' : 'Lưu thay đổi'}
                        </button>
                        {isDirty && (
                          <span className="text-[11px] font-semibold text-amber-600">
                            Có thay đổi chưa lưu ({checkedPermIds.size} quyền được chọn)
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-4 pt-1 max-h-[62vh] overflow-y-auto pr-1">
                      {permissionsByModule
                        .filter((g) => g.items.length > 0)
                        .map(({ module, items }) => {
                          const checkedCount = items.filter((p) => checkedPermIds.has(p.id)).length;
                          const allChecked = items.length > 0 && checkedCount === items.length;
                          const indeterminate = checkedCount > 0 && checkedCount < items.length;

                          return (
                            <div
                              key={module.id}
                              className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white"
                            >
                              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                <ModuleSelectAllCheckbox
                                  checked={allChecked}
                                  indeterminate={indeterminate}
                                  disabled={!canUpdateRoleGroup}
                                  onChange={() => toggleModulePermissions(items)}
                                />
                                <span className="text-xs font-extrabold text-slate-900">
                                  {module.nameVi}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                                  {items.length}
                                </span>
                              </label>

                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-2.5 pl-6">
                                {items.map((perm) => {
                                  const isChecked = checkedPermIds.has(perm.id);
                                  return (
                                    <label
                                      key={perm.id}
                                      title={`${perm.code}${perm.description ? ` — ${perm.description}` : ''}`}
                                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none hover:text-slate-900"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        disabled={!canUpdateRoleGroup}
                                        onChange={() => togglePermission(perm.id)}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                                      />
                                      <span className="truncate">{perm.nameVi}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Vui lòng chọn một nhóm quyền ở danh sách bên trái
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Quản lý quyền */}
            {activeTab === 'PERMISSIONS' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Danh sách quyền trong hệ thống
                  </h2>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex-1 max-w-md flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                    <input
                      type="text"
                      value={permSearch}
                      onChange={(e) => setPermSearch(e.target.value)}
                      placeholder="Tìm quyền..."
                      className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    {canSyncPerm && (
                      <button
                        type="button"
                        disabled={syncingPerms}
                        onClick={handleSyncPermissions}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingPerms ? 'animate-spin' : ''}`} />
                        <span>{syncingPerms ? 'Đang đồng bộ...' : 'Đồng bộ quyền'}</span>
                      </button>
                    )}
                    {canCreatePerm && (
                      <button
                        type="button"
                        onClick={openCreatePermModal}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Thêm quyền</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                  {filteredPermGroups.map(({ module, items }) => (
                    <div key={module.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">{module.nameVi}</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                          {items.length}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                        {items.map((p) => (
                          <div
                            key={p.id}
                            className="group flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <code className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                {p.code}
                              </code>
                              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/60 font-medium">
                                {p.nameVi}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60 font-medium">
                                {p.nameEn}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                              {canUpdatePerm && (
                                <button
                                  type="button"
                                  onClick={() => openEditPermModal(p)}
                                  title="Sửa quyền"
                                  className="p-1 rounded hover:bg-white text-slate-400 hover:text-blue-600"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDeletePerm && !p.isSystem && (
                                <button
                                  type="button"
                                  onClick={() => handleDeletePermission(p)}
                                  title="Xóa quyền"
                                  className="p-1 rounded hover:bg-white text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {filteredPermGroups.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Không tìm thấy quyền phù hợp
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Quản lý nhóm quyền (Module) */}
            {activeTab === 'MODULES' && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Danh sách nhóm quyền (module)
                  </h2>
                  <span className="text-xs text-slate-500 font-medium">
                    {filteredModules.length} / {modules.length} nhóm quyền
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex-1 max-w-md flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                    <input
                      type="text"
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="Tìm nhóm quyền..."
                      className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  {canManageModule && (
                    <button
                      type="button"
                      onClick={openCreateModuleModal}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm nhóm quyền</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[60vh] overflow-y-auto pr-1">
                  {filteredModules.map((mod) => {
                    const palette = MODULE_COLOR_CLASSES[mod.color] || MODULE_COLOR_CLASSES.indigo;
                    const initial = (mod.nameVi || mod.code || 'M').trim().charAt(0).toUpperCase();

                    return (
                      <div
                        key={mod.id}
                        className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 hover:border-blue-200 hover:shadow-xs transition-all bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl ${palette.bg} ${palette.text} font-extrabold text-sm flex items-center justify-center shrink-0`}
                          >
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {mod.nameVi}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {mod.nameEn}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canManageModule && (
                            <button
                              type="button"
                              onClick={() => openEditModuleModal(mod)}
                              title="Sửa module"
                              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-blue-600 transition-opacity"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManageModule && !mod.isSystem && (
                            <button
                              type="button"
                              onClick={() => handleDeleteModule(mod)}
                              title="Xóa module"
                              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-rose-600 transition-opacity"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${palette.pill}`}
                          >
                            {mod.permissionCount} quyền
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Thêm / Sửa Nhóm quyền (Role Group) */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRoleGroup}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingRole ? 'Cập nhật nhóm quyền' : 'Thêm nhóm quyền mới'}
              </h3>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mã nhóm quyền *</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingRole?.isSystem)}
                  value={roleForm.code}
                  onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })}
                  placeholder="VD: NQ05"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên nhóm quyền *</label>
                <input
                  type="text"
                  required
                  value={roleForm.displayName}
                  onChange={(e) => setRoleForm({ ...roleForm, displayName: e.target.value })}
                  placeholder="VD: RECRUITER, BOD, HR_ASSISTANT..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cổng truy cập *</label>
                <select
                  disabled={Boolean(editingRole?.isSystem)}
                  value={roleForm.portalType}
                  onChange={(e) =>
                    setRoleForm({
                      ...roleForm,
                      portalType: e.target.value as 'ADMIN' | 'CANDIDATE',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                >
                  <option value="ADMIN">Cổng Quản trị & Tuyển dụng (ADMIN)</option>
                  <option value="CANDIDATE">Cổng Ứng viên (CANDIDATE)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  placeholder="Mô tả phạm vi chức năng của nhóm quyền..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {editingRole ? 'Cập nhật' : 'Tạo nhóm quyền'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Thêm / Sửa Quyền */}
      {permModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPermission}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingPerm ? 'Cập nhật quyền' : 'Thêm quyền mới'}
              </h3>
              <button
                type="button"
                onClick={() => setPermModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nhóm quyền (Module) *</label>
                <select
                  required
                  value={permForm.moduleId}
                  onChange={(e) => setPermForm({ ...permForm, moduleId: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nameVi} ({m.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mã quyền (code) *</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingPerm?.isSystem)}
                  value={permForm.code}
                  onChange={(e) => setPermForm({ ...permForm, code: e.target.value })}
                  placeholder="VD: job:export"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên tiếng Việt *</label>
                <input
                  type="text"
                  required
                  value={permForm.nameVi}
                  onChange={(e) => setPermForm({ ...permForm, nameVi: e.target.value })}
                  placeholder="VD: Xuất danh sách tin tuyển dụng"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên tiếng Anh *</label>
                <input
                  type="text"
                  required
                  value={permForm.nameEn}
                  onChange={(e) => setPermForm({ ...permForm, nameEn: e.target.value })}
                  placeholder="VD: Export jobs"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mô tả</label>
                <input
                  type="text"
                  value={permForm.description}
                  onChange={(e) => setPermForm({ ...permForm, description: e.target.value })}
                  placeholder="Mô tả chi tiết quyền..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPermModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {editingPerm ? 'Cập nhật' : 'Thêm quyền'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Thêm / Sửa Module (Nhóm quyền) */}
      {moduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitModule}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingModule ? 'Cập nhật nhóm quyền (module)' : 'Thêm nhóm quyền (module)'}
              </h3>
              <button
                type="button"
                onClick={() => setModuleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mã module *</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingModule?.isSystem)}
                  value={moduleForm.code}
                  onChange={(e) => setModuleForm({ ...moduleForm, code: e.target.value })}
                  placeholder="VD: audit_log"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên tiếng Việt *</label>
                <input
                  type="text"
                  required
                  value={moduleForm.nameVi}
                  onChange={(e) => setModuleForm({ ...moduleForm, nameVi: e.target.value })}
                  placeholder="VD: Nhật ký hệ thống"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên tiếng Anh *</label>
                <input
                  type="text"
                  required
                  value={moduleForm.nameEn}
                  onChange={(e) => setModuleForm({ ...moduleForm, nameEn: e.target.value })}
                  placeholder="VD: Audit Log"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Màu hiển thị</label>
                <select
                  value={moduleForm.color}
                  onChange={(e) => setModuleForm({ ...moduleForm, color: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {Object.keys(MODULE_COLOR_CLASSES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModuleModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {editingModule ? 'Cập nhật' : 'Thêm module'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default RoleGroupsPage;
