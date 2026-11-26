import React, { useState, useEffect, useCallback } from 'react';
import { Department } from '@/types';
import { departmentApi } from '@/api';
import { Plus, Search, X } from 'lucide-react';
import { Table, Column } from '@/components/ui/Table';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const DepartmentManagementPage: React.FC = () => {
  const { currentRole } = useAuth();
  const canCreateDepartment = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER'].includes(currentRole || '');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDepartments = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    departmentApi
      .getDepartments()
      .then((res) => {
        setDepartments(res || []);
      })
      .catch(() => {
        if (showSpinner) setDepartments([]);
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadDepartments(true);
  }, [loadDepartments]);

  useRealtimeEvent(
    ['MASTER_DATA_UPDATED', 'VISIBILITY_SYNC'],
    () => loadDepartments(false)
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await departmentApi.createDepartment({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim(),
      });
      setDepartments((prev) => [created, ...prev]);
      setModalOpen(false);
      setName('');
      setCode('');
      setDescription('');
    } catch (err: any) {
      alert(err?.message || 'Không thể tạo phòng ban');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(keyword.toLowerCase()) ||
      d.code.toLowerCase().includes(keyword.toLowerCase())
  );

  const columns: Column<Department>[] = [
    {
      key: 'name',
      header: 'Tên phòng ban',
      render: (d) => (
        <div>
          <span className="font-bold text-slate-900">{d.name}</span>
          <p className="text-[11px] text-slate-500">{d.description}</p>
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Mã phòng ban',
      render: (d) => (
        <span className="px-2.5 py-1 rounded-md font-mono font-bold text-xs bg-slate-100 text-slate-700 border border-slate-200">
          {d.code}
        </span>
      ),
    },
    {
      key: 'id',
      header: 'Trạng thái',
      align: 'center',
      render: () => (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Đang hoạt động
        </span>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Phòng ban</h1>
          <p className="text-xs text-slate-500 mt-1">
            Cơ cấu tổ chức doanh nghiệp và các đơn vị tuyển dụng
          </p>
        </div>

        {canCreateDepartment && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm phòng ban</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center">
        <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm theo tên phòng ban hoặc mã bộ phận..."
          className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Đang tải phòng ban...</div>
      ) : (
        <Table
          columns={columns}
          data={filtered}
          rowKey={(d) => d.id}
          emptyText="Không tìm thấy phòng ban nào."
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-slate-900">Thêm phòng ban mới</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Tên phòng ban *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Phòng Công nghệ"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Mã phòng ban *</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ví dụ: TECH"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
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
                  {submitting ? 'Đang lưu...' : 'Lưu phòng ban'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentManagementPage;
