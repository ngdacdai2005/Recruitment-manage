import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Power, Search, X } from 'lucide-react';
import { Department, Position } from '@/types';
import { departmentApi, positionApi } from '@/api';
import { Table, Column } from '@/components/ui/Table';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const PositionsPage: React.FC = () => {
  const { currentRole } = useAuth();
  const canManagePosition = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER'].includes(currentRole || '');
  const [positions, setPositions] = useState<Position[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [departmentId, setDepartmentId] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPositions = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    Promise.all([
      positionApi.getAllPositions().catch(() => null),
      departmentApi.getDepartments().catch(() => null),
    ])
      .then(([posRes, deptRes]) => {
        if (posRes) setPositions(posRes);
        if (deptRes) {
          setDepartments(deptRes);
          if (deptRes.length > 0 && showSpinner) setDepartmentId(deptRes[0].id);
        }
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadPositions(true);
  }, [loadPositions]);

  useRealtimeEvent(
    ['MASTER_DATA_UPDATED', 'VISIBILITY_SYNC'],
    () => loadPositions(false)
  );

  const openCreateModal = () => {
    setEditingPosition(null);
    setName('');
    setCode('');
    setDepartmentId(departments[0]?.id || 0);
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (pos: Position) => {
    setEditingPosition(pos);
    setName(pos.name);
    setCode(pos.code);
    setDepartmentId(pos.departmentId || 0);
    setDescription(pos.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim() || undefined,
        departmentId: departmentId || undefined,
      };
      if (editingPosition) {
        const updated = await positionApi.updatePosition(editingPosition.id, payload);
        setPositions((prev) => prev.map((p) => (p.id === editingPosition.id ? updated : p)));
      } else {
        const created = await positionApi.createPosition(payload);
        setPositions((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingPosition(null);
      setName('');
      setCode('');
      setDescription('');
    } catch (err: any) {
      alert(err?.message || 'Không thể lưu chức vụ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (pos: Position) => {
    try {
      const updated = await positionApi.togglePositionActive(pos.id);
      setPositions((prev) => prev.map((p) => (p.id === pos.id ? updated : p)));
    } catch (err: any) {
      alert(err?.message || 'Không thể đổi trạng thái chức vụ');
    }
  };

  const filtered = positions.filter((p) => {
    if (deptFilter !== 'ALL' && String(p.departmentId) !== deptFilter) return false;
    if (keyword.trim()) {
      const kw = keyword.toLowerCase();
      return (
        p.name.toLowerCase().includes(kw) ||
        p.code.toLowerCase().includes(kw) ||
        (p.departmentName || '').toLowerCase().includes(kw)
      );
    }
    return true;
  });

  const columns: Column<Position>[] = [
    {
      key: 'code',
      header: 'Mã chức vụ',
      render: (p) => (
        <span className="px-2.5 py-1 rounded-md font-mono font-bold text-xs bg-slate-100 text-slate-700 border border-slate-200">
          {p.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Tên chức vụ',
      render: (p) => (
        <div>
          <div className="font-bold text-slate-900">{p.name}</div>
          {p.description && <div className="text-[11px] text-slate-500">{p.description}</div>}
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Phòng ban',
      render: (p) => <span className="font-medium text-slate-700">{p.departmentName || 'Dùng chung'}</span>,
    },
    {
      key: 'isActive',
      header: 'Trạng thái',
      align: 'center',
      render: (p) => (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
            p.isActive !== false
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {p.isActive !== false ? 'Đang áp dụng' : 'Tạm ngưng'}
        </span>
      ),
    },
    ...(canManagePosition
      ? [
          {
            key: 'id' as keyof Position,
            header: 'Thao tác',
            align: 'right' as const,
            render: (p: Position) => (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditModal(p)}
                  title="Chỉnh sửa chức vụ"
                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleActive(p)}
                  title={p.isActive !== false ? 'Tạm ngưng chức vụ' : 'Kích hoạt lại'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    p.isActive !== false
                      ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                      : 'text-emerald-600 hover:bg-emerald-50'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Chức vụ</h1>
          <p className="text-xs text-slate-500 mt-1">
            Danh mục chức vụ và vị trí công việc theo từng phòng ban
          </p>
        </div>

        {canManagePosition && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm chức vụ</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 w-full flex items-center bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
          <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo tên hoặc mã chức vụ..."
            className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
        >
          <option value="ALL">Tất cả phòng ban</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id.toString()}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Đang tải danh mục chức vụ...</div>
      ) : (
        <Table
          columns={columns}
          data={filtered}
          rowKey={(p) => p.id}
          emptyText="Chưa có chức vụ nào."
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-slate-900">
                {editingPosition ? `Chỉnh sửa chức vụ (${editingPosition.code})` : 'Thêm chức vụ mới'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Tên chức vụ *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Team Leader"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Mã chức vụ *</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ví dụ: TL_TECH"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Phòng ban</label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                >
                  <option value={0}>Dùng chung (tất cả phòng ban)</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Mô tả</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu chức vụ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PositionsPage;
