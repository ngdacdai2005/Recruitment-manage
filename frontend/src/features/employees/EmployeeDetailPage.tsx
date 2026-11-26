import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Mail, Phone, CreditCard, Briefcase, User as UserIcon } from 'lucide-react';
import { Employee } from '@/types';
import { employeeApi } from '@/api';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  const loadEmployee = useCallback((showSpinner = true) => {
    if (!id) return;
    if (showSpinner) setLoading(true);
    employeeApi
      .getEmployeeById(Number(id))
      .then((res) => setEmployee(res))
      .catch(() => {
        if (showSpinner) setEmployee(null);
      })
      .finally(() => {
        if (showSpinner) setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadEmployee(true);
  }, [loadEmployee]);

  useRealtimeEvent(
    ['EMPLOYEE_UPDATED', 'USER_UPDATED', 'MASTER_DATA_UPDATED', 'VISIBILITY_SYNC'],
    () => loadEmployee(false)
  );

  if (loading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-indigo-600" />
        <p className="text-xs text-slate-500">Đang tải hồ sơ nhân viên...</p>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-base font-bold text-slate-800">Không tìm thấy hồ sơ nhân viên</p>
        <Link to="/admin/employees" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Quay lại danh sách nhân viên
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      <div className="space-y-1">
        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <Link to="/admin/employees" className="hover:text-slate-700">
            Nhân viên
          </Link>
          <span>/</span>
          <span className="text-slate-700 font-semibold">Chi tiết nhân viên</span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/employees')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
      </div>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-indigo-600 text-white font-extrabold text-lg flex items-center justify-center shrink-0">
            {employee.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">{employee.fullName}</h1>
              <span className="px-2.5 py-0.5 rounded-md font-mono font-bold text-xs bg-slate-100 text-slate-700 border border-slate-200">
                {employee.employeeCode}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {employee.email}
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {employee.phone}
              </span>
            </div>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border ${
            employee.status === 1
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-500 border-slate-200'
          }`}
        >
          {employee.status === 1 ? '● Đang hoạt động' : '● Tạm khóa'}
        </span>
      </div>

      {/* Personal Info */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-indigo-600" />
          <span>1. Thông tin cá nhân & Tài khoản</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Giới tính</span>
            <span className="font-bold text-slate-900">
              {employee.gender === 'FEMALE' ? 'Nữ' : employee.gender === 'MALE' ? 'Nam' : 'Khác'}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Ngày sinh</span>
            <span className="font-bold text-slate-900">{employee.dob || 'Chưa cập nhật'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Vai trò hệ thống</span>
            <span className="font-bold text-indigo-600">{employee.roleName || '-'}</span>
          </div>
          <div className="sm:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Địa chỉ</span>
            <span className="font-bold text-slate-900">{employee.address || 'Chưa cập nhật'}</span>
          </div>
        </div>
      </div>

      {/* Legal & Bank */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-indigo-600" />
          <span>2. Pháp lý CCCD & Ngân hàng</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Số CCCD</span>
            <span className="font-mono font-bold text-slate-900">{employee.cccd || '-'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Ngày cấp</span>
            <span className="font-bold text-slate-900">{employee.cccdIssueDate || '-'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Nơi cấp</span>
            <span className="font-bold text-slate-900">{employee.cccdIssuePlace || '-'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Số tài khoản</span>
            <span className="font-mono font-bold text-slate-900">
              {employee.bankAccount || '-'}
            </span>
          </div>
          <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Ngân hàng</span>
            <span className="font-bold text-slate-900">{employee.bankName || '-'}</span>
          </div>
        </div>
      </div>

      {/* Contract & Organization */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-indigo-600" />
          <span>3. Hợp đồng & Tổ chức</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Phòng ban</span>
            <span className="font-bold text-slate-900">{employee.departmentName || '-'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Chức vụ</span>
            <span className="font-bold text-slate-900">{employee.positionName || '-'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Cấp bậc</span>
            <span className="font-bold text-indigo-600">{employee.jobLevel || 'Chưa cập nhật'}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Loại hợp đồng</span>
            <span className="font-bold text-indigo-600">{employee.contractType}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Ngày vào làm</span>
            <span className="font-bold text-slate-900">{employee.joinDate}</span>
          </div>
          {employee.sourceApplicationId && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
              <span className="text-slate-500 block">Nguồn tuyển dụng</span>
              <Link
                to={`/admin/candidates/${employee.sourceApplicationId}`}
                className="font-bold text-indigo-600 hover:underline inline-block mt-0.5"
              >
                Xem hồ sơ trúng tuyển →
              </Link>
            </div>
          )}
          <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block">Thời hạn hợp đồng</span>
            <span className="font-bold text-slate-900">
              {employee.contractStartDate || '-'} → {employee.contractEndDate || 'Không xác định'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmployeeDetailPage;
