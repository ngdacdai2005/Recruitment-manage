import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Trash2,
  X,
  AlertCircle,
  RotateCcw,
  Eye,
  Edit3,
} from 'lucide-react';
import { Job, JobStatus, Department, Position } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';
import { jobApi, departmentApi, positionApi } from '@/api';

const formatDate = (val?: string) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val.split('T')[0];
  return d.toLocaleDateString('vi-VN');
};

export const AdminJobsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentRole } = useAuth();
  const canCreateOrEdit = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER'].includes(currentRole || '');
  const canDeleteJob = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER'].includes(currentRole || '');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [creatorFilter, setCreatorFilter] = useState<string>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);

  const loadData = useCallback((showSpinner = true) => {
    if (showSpinner) setLoading(true);
    Promise.all([
      jobApi.getAdminJobs({ size: 100 }).catch((err) => {
        console.warn('Could not fetch admin jobs:', err);
        return null;
      }),
      departmentApi.getDepartments().catch((err) => {
        console.warn('Could not fetch departments:', err);
        return null;
      }),
      positionApi.getAllPositions().catch((err) => {
        console.warn('Could not fetch positions:', err);
        return null;
      }),
    ])
      .then(([jobsRes, deptsRes, posRes]) => {
        if (jobsRes && jobsRes.content) {
          setJobs(jobsRes.content);
        } else if (showSpinner) {
          setJobs([]);
        }
        if (deptsRes && Array.isArray(deptsRes)) {
          setDepartments(deptsRes);
          if (deptsRes.length > 0 && showSpinner) {
            setNewDeptId(deptsRes[0].id);
          }
        } else if (showSpinner) {
          setDepartments([]);
        }
        if (posRes && Array.isArray(posRes)) {
          setPositions(posRes);
        } else if (showSpinner) {
          setPositions([]);
        }
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  useRealtimeEvent(
    ['JOB_UPDATED', 'MASTER_DATA_UPDATED', 'APPLICATION_UPDATED', 'VISIBILITY_SYNC'],
    () => loadData(false)
  );

  // Create / Edit Job Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDeptId, setNewDeptId] = useState<number>(1);
  const [newPositionId, setNewPositionId] = useState<number | ''>('');
  const [newLevel, setNewLevel] = useState('Senior');
  const [newType, setNewType] = useState('Full-time');
  const [newLocation, setNewLocation] = useState('Hà Nội (Hybrid)');
  const [newSalaryMin, setNewSalaryMin] = useState('25000000');
  const [newSalaryMax, setNewSalaryMax] = useState('45000000');
  const [newQuantity, setNewQuantity] = useState(1);
  const [newDeadline, setNewDeadline] = useState('2026-12-31');
  const [newDesc, setNewDesc] = useState('Mô tả công việc và trách nhiệm chính...');
  const [newReq, setNewReq] = useState('Yêu cầu về kỹ năng và kinh nghiệm...');
  const [newBen, setNewBen] = useState('Quyền lợi, chế độ thưởng và bảo hiểm...');

  const uniqueCreators = Array.from(
    new Map(
      jobs
        .filter((j) => j.createdBy?.id)
        .map((j) => [j.createdBy!.id, j.createdBy!])
    ).values()
  );

  const filteredJobs = jobs.filter((j) => {
    if (statusFilter !== 'ALL' && j.status !== statusFilter) return false;
    if (creatorFilter !== 'ALL' && j.createdBy?.id?.toString() !== creatorFilter) return false;
    if (keyword.trim()) {
      const kw = keyword.toLowerCase();
      const matchTitle = j.title.toLowerCase().includes(kw);
      const matchCode = (j.requestCode || `RR-${j.id}`).toLowerCase().includes(kw);
      if (!matchTitle && !matchCode) return false;
    }
    return true;
  });

  const handleDeleteJob = async (job: Job) => {
    if (!window.confirm(`Xác nhận xóa yêu cầu "${job.requestCode || job.title}"?`)) return;
    setActionError(null);
    try {
      await jobApi.deleteJob(job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
    } catch (err: any) {
      setActionError(err?.message || 'Không thể xóa yêu cầu tuyển dụng này');
    }
  };

  const openCreateModal = () => {
    setEditingJob(null);
    setModalError(null);
    setNewTitle('');
    const defaultDept = departments[0]?.id || 1;
    setNewDeptId(defaultDept);
    setNewPositionId('');
    setNewLevel('Senior');
    setNewType('Full-time');
    setNewLocation('Hà Nội (Hybrid)');
    setNewSalaryMin('25000000');
    setNewSalaryMax('45000000');
    setNewQuantity(1);
    setNewDeadline('2026-12-31');
    setNewDesc('Mô tả công việc và trách nhiệm chính...');
    setNewReq('Yêu cầu về kỹ năng và kinh nghiệm...');
    setNewBen('Quyền lợi, chế độ thưởng và bảo hiểm...');
    setIsModalOpen(true);
  };

  const openEditModal = (job: Job) => {
    setEditingJob(job);
    setModalError(null);
    setNewTitle(job.title);
    setNewDeptId(job.department?.id || departments[0]?.id || 1);
    setNewPositionId(job.position?.id || '');
    setNewLevel(job.jobLevel || 'Senior');
    setNewType(job.employmentType || 'Full-time');
    setNewLocation(job.location || '');
    setNewSalaryMin(job.salaryMin != null ? String(job.salaryMin) : '');
    setNewSalaryMax(job.salaryMax != null ? String(job.salaryMax) : '');
    setNewQuantity(job.quantity || 1);
    setNewDeadline(job.deadline || '');
    setNewDesc(job.description || '');
    setNewReq(job.requirements || '');
    setNewBen(job.benefits || '');
    setIsModalOpen(true);
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const sMin = newSalaryMin ? Number(newSalaryMin) : undefined;
    const sMax = newSalaryMax ? Number(newSalaryMax) : undefined;
    if (sMin !== undefined && sMax !== undefined && sMin > sMax) {
      setModalError('Mức lương tối thiểu không được lớn hơn mức lương tối đa.');
      return;
    }

    setIsSubmitting(true);
    const dept = departments.find((d) => d.id === newDeptId) || departments[0];

    const jobData: Partial<Job> = {
      title: newTitle.trim(),
      slug: newTitle.trim().toLowerCase().replace(/\s+/g, '-'),
      department: dept,
      jobLevel: newLevel,
      employmentType: newType,
      location: newLocation.trim(),
      salaryMin: sMin,
      salaryMax: sMax,
      quantity: newQuantity,
      deadline: newDeadline,
      description: newDesc,
      requirements: newReq,
      benefits: newBen,
      ...(editingJob ? {} : { status: currentRole === 'ROLE_RECRUITER' ? 'PENDING_APPROVAL' : 'PUBLISHED' }),
    };

    try {
      const posIdParam = typeof newPositionId === 'number' ? newPositionId : undefined;
      if (editingJob) {
        const updated = await jobApi.updateJob(editingJob.id, jobData, newDeptId, posIdParam);
        setJobs((prev) => prev.map((j) => (j.id === editingJob.id ? updated : j)));
      } else {
        const created = await jobApi.createJob(jobData, newDeptId, posIdParam);
        setJobs((prev) => [created, ...prev]);
      }
      setIsModalOpen(false);
      setEditingJob(null);
      setNewTitle('');
    } catch (err: any) {
      const errorMsg = err?.message || 'Không thể lưu yêu cầu tuyển dụng';
      setModalError(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: JobStatus) => {
    switch (status) {
      case 'PUBLISHED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Đang tuyển
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Chờ duyệt
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Từ chối
          </span>
        );
      case 'CLOSED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
            Đóng yêu cầu
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
            Bản nháp
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Quản lý tuyển dụng</h1>
        <p className="text-xs text-slate-500 mt-1">
          Quản lý danh sách các yêu cầu tuyển dụng
        </p>
      </div>

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Action Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-end gap-3">
        <div className="flex-1 space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Từ khóa
          </label>
          <div className="flex items-center bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
            <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Nhập mã hoặc vị trí tuyển dụng..."
              className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Trạng thái
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PUBLISHED">Đang tuyển</option>
            <option value="PENDING_APPROVAL">Chờ duyệt</option>
            <option value="REJECTED">Từ chối</option>
            <option value="CLOSED">Đóng yêu cầu</option>
            <option value="DRAFT">Bản nháp</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Người tạo
          </label>
          <select
            value={creatorFilter}
            onChange={(e) => setCreatorFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none"
          >
            <option value="ALL">Tất cả</option>
            {uniqueCreators.map((u) => (
              <option key={u.id} value={u.id.toString()}>
                {u.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setKeyword('');
              setStatusFilter('ALL');
              setCreatorFilter('ALL');
              loadData();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>

          {canCreateOrEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo yêu cầu</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">STT</th>
                <th className="py-3.5 px-4">Mã tuyển dụng</th>
                <th className="py-3.5 px-4">Vị trí tuyển dụng</th>
                <th className="py-3.5 px-4">Cấp bậc</th>
                <th className="py-3.5 px-4 text-center">Số lượng</th>
                <th className="py-3.5 px-4">Người tạo</th>
                <th className="py-3.5 px-4">Ngày tạo</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Đang tải danh sách yêu cầu tuyển dụng...
                  </td>
                </tr>
              ) : filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-sm text-slate-600">
                      Chưa có yêu cầu tuyển dụng nào
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Bấm "+ Tạo yêu cầu" để tạo yêu cầu tuyển dụng mới.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job, idx) => (
                  <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-500">{idx + 1}</td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/jobs/${job.id}`)}
                        className="font-mono font-semibold text-indigo-600 hover:underline"
                      >
                        {job.requestCode || `RR-${job.id}`}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{job.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {job.department?.name || 'Chưa phân bổ'} • {job.location}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {job.jobLevel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {(() => {
                        const hired = job.hiredCount ?? 0;
                        const isFilled = job.quantity > 0 && hired >= job.quantity;
                        return (
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                isFilled
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'text-slate-800'
                              }`}
                            >
                              {hired}/{job.quantity}
                            </span>
                            {isFilled && (
                              <span className="text-[10px] font-semibold text-emerald-600">
                                Đủ chỉ tiêu
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {(job.createdBy?.fullName || 'S').charAt(0).toUpperCase()}
                        </span>
                        <span className="font-medium text-slate-800 truncate max-w-[140px]">
                          {job.createdBy?.fullName || 'System Admin'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">{formatDate(job.createdAt)}</td>
                    <td className="py-3.5 px-4">{getStatusBadge(job.status)}</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/jobs/${job.id}`)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Xem chi tiết yêu cầu"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canCreateOrEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(job)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Chỉnh sửa yêu cầu"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canDeleteJob && (
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Xóa yêu cầu"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Job Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 p-6 shrink-0 bg-white">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  {editingJob ? `Chỉnh sửa yêu cầu (${editingJob.requestCode || `RR-${editingJob.id}`})` : 'Tạo yêu cầu tuyển dụng mới'}
                </h3>
                <p className="text-xs text-slate-500">
                  Mã yêu cầu (RR-...) sẽ được hệ thống cấp tự động sau khi lưu
                </p>
              </div>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setModalError(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mx-6 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 shrink-0 text-xs">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 text-rose-700">{modalError}</div>
              </div>
            )}

            <form onSubmit={handleCreateJob} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Tên vị trí tuyển dụng *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ví dụ: Java Fullstack Developer..."
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Số lượng *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newQuantity}
                      onChange={(e) => setNewQuantity(Number(e.target.value) || 1)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Phòng ban *</label>
                    <select
                      value={newDeptId}
                      onChange={(e) => {
                        setNewDeptId(Number(e.target.value));
                        setNewPositionId('');
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Chức vụ chuẩn (tùy chọn)</label>
                    <select
                      value={newPositionId}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : '';
                        setNewPositionId(val);
                        if (val && !newTitle.trim()) {
                          const matchedPos = positions.find((p) => p.id === val);
                          if (matchedPos) setNewTitle(matchedPos.name);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="">-- Tự động đối chiếu theo tiêu đề --</option>
                      {positions
                        .filter((p) => p.isActive !== false && (!p.departmentId || p.departmentId === newDeptId))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Cấp bậc</label>
                    <select
                      value={newLevel}
                      onChange={(e) => setNewLevel(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="Intern">Intern</option>
                      <option value="Fresher">Fresher</option>
                      <option value="Junior">Junior</option>
                      <option value="Middle">Middle</option>
                      <option value="Senior">Senior</option>
                      <option value="Leader">Leader</option>
                      <option value="Manager">Manager</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Hình thức làm việc
                    </label>
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Địa điểm</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Lương tối thiểu
                    </label>
                    <input
                      type="number"
                      value={newSalaryMin}
                      onChange={(e) => setNewSalaryMin(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Lương tối đa</label>
                    <input
                      type="number"
                      value={newSalaryMax}
                      onChange={(e) => setNewSalaryMax(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Hạn nộp</label>
                    <input
                      type="date"
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Mô tả công việc
                  </label>
                  <textarea
                    rows={3}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Yêu cầu ứng viên
                  </label>
                  <textarea
                    rows={3}
                    value={newReq}
                    onChange={(e) => setNewReq(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Quyền lợi & Đãi ngộ
                  </label>
                  <textarea
                    rows={2}
                    value={newBen}
                    onChange={(e) => setNewBen(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 p-4 border-t border-slate-100 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setModalError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs"
                >
                  {isSubmitting ? 'Đang lưu...' : editingJob ? 'Lưu thay đổi' : 'Tạo yêu cầu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
