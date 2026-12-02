import React, { useState, useEffect } from 'react';
import { 
  User as UserIcon, 
  Mail, 
  Phone, 
  ShieldCheck, 
  KeyRound, 
  Save, 
  Calendar, 
  CheckCircle, 
  AlertCircle, 
  Eye, 
  EyeOff,
  Layers,
  Sparkles,
  Building2,
  Briefcase,
  CreditCard,
  FileBadge,
  UserCheck,
  Edit3,
  X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/api';
import { getModulesByUser } from '@/config/modules';

export const UserProfilePage: React.FC = () => {
  const { currentUser, currentRole, permissions, portalType, setCurrentUser } = useAuth();

  const [activeTab, setActiveTab] = useState<'INFO' | 'EMPLOYEE' | 'PERMISSIONS' | 'PASSWORD'>('INFO');
  const [employeeInfo, setEmployeeInfo] = useState<any>(null);

  // Form profile state
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [infoSnapshot, setInfoSnapshot] = useState({
    fullName: currentUser?.fullName || '',
    phone: currentUser?.phone || '',
    avatarUrl: currentUser?.avatarUrl || '',
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Form password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      const nextFullName = currentUser.fullName || '';
      const nextPhone = currentUser.phone || '';
      const nextAvatarUrl = currentUser.avatarUrl || '';
      setFullName(nextFullName);
      setPhone(nextPhone);
      setAvatarUrl(nextAvatarUrl);
      setInfoSnapshot({
        fullName: nextFullName,
        phone: nextPhone,
        avatarUrl: nextAvatarUrl,
      });
    }
  }, [currentUser?.id]);

  useEffect(() => {
    authApi.getProfile()
      .then(res => {
        if (res) {
          if (res.employeeInfo) {
            setEmployeeInfo(res.employeeInfo);
          }
          const synced = {
            fullName: res.fullName ?? currentUser?.fullName ?? '',
            phone: res.phone ?? currentUser?.phone ?? '',
            avatarUrl: res.avatarUrl ?? currentUser?.avatarUrl ?? '',
          };
          setFullName(synced.fullName);
          setPhone(synced.phone);
          setAvatarUrl(synced.avatarUrl);
          setInfoSnapshot(synced);
        }
      })
      .catch(() => {});
  }, [currentUser?.id]);

  const handleStartEditInfo = () => {
    setProfileError(null);
    setProfileSuccess(null);
    setIsEditingInfo(true);
  };

  const handleCancelEditInfo = () => {
    setFullName(infoSnapshot.fullName);
    setPhone(infoSnapshot.phone);
    setAvatarUrl(infoSnapshot.avatarUrl);
    setProfileError(null);
    setIsEditingInfo(false);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileSuccess(null);
    setProfileError(null);

    try {
      const updated = await authApi.updateProfile({
        fullName,
        phone,
        avatarUrl,
      });

      if (updated) {
        setCurrentUser((prev: any) => (prev ? { ...prev, ...updated } : updated));
        if (updated.employeeInfo) {
          setEmployeeInfo(updated.employeeInfo);
        }
        const savedInfo = {
          fullName: updated.fullName ?? fullName,
          phone: updated.phone ?? phone,
          avatarUrl: updated.avatarUrl ?? avatarUrl,
        };
        setInfoSnapshot(savedInfo);
        setIsEditingInfo(false);
        setProfileSuccess('Cập nhật hồ sơ thông tin thành công!');
        setTimeout(() => setProfileSuccess(null), 4000);
      }
    } catch (err: any) {
      setProfileError(err?.message || 'Không thể cập nhật hồ sơ, vui lòng thử lại.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdLoading(true);
    setPwdSuccess(null);
    setPwdError(null);

    if (newPassword.length < 6) {
      setPwdError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      setPwdLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      setPwdLoading(false);
      return;
    }

    try {
      await authApi.changePassword(oldPassword, newPassword);
      setPwdSuccess('Đổi mật khẩu thành công! Hãy lưu nhớ mật khẩu mới của bạn.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPwdSuccess(null), 5000);
    } catch (err: any) {
      setPwdError(err?.message || 'Đổi mật khẩu thất bại, vui lòng kiểm tra lại mật khẩu cũ.');
    } finally {
      setPwdLoading(false);
    }
  };

  const getRoleDisplayName = (role: string | null | undefined) => {
    if (currentUser?.roleDisplayName) {
      return `${currentUser.roleDisplayName}${currentUser.roleCode ? ` (${currentUser.roleCode})` : ''}`;
    }
    switch (role) {
      case 'ROLE_ADMIN':
      case 'ROLE_SUPER_ADMIN': return 'Quản trị viên (Admin)';
      case 'ROLE_HR':
      case 'ROLE_HR_MANAGER': return 'Nhân sự & Tuyển dụng (HR)';
      case 'ROLE_LEADER':
      case 'ROLE_INTERVIEWER': return 'Trưởng bộ phận / Phỏng vấn (Leader)';
      case 'ROLE_CANDIDATE': return 'Ứng viên (Candidate)';
      default: return role || 'Người dùng';
    }
  };

  const authorizedModules = getModulesByUser(currentRole, permissions, undefined, portalType);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Profile Summary */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative">
            <img
              src={avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'}
              alt={fullName}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-indigo-200 shadow-md"
            />
            <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 border-2 border-white rounded-full"></span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 leading-tight">{fullName || 'Người dùng'}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wide">
                {getRoleDisplayName(currentRole)}
              </span>
              {employeeInfo?.employeeCode && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                  {employeeInfo.employeeCode}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentUser?.email}</span>
              {employeeInfo?.department && (
                <span className="text-slate-400">• {employeeInfo.department}</span>
              )}
            </p>
          </div>
        </div>

        {/* Quick info tag */}
        <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-200/80 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span>{employeeInfo?.position || 'Nhân sự Doanh nghiệp'}</span>
          </div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex flex-wrap rounded-2xl bg-white p-1.5 border border-slate-200 shadow-2xs max-w-2xl gap-1">
        <button
          onClick={() => setActiveTab('INFO')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'INFO'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>Thông tin cá nhân</span>
        </button>

        <button
          onClick={() => setActiveTab('EMPLOYEE')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'EMPLOYEE'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Hồ sơ nhân sự công ty</span>
          {employeeInfo?.employeeCode && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-0.5"></span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('PERMISSIONS')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'PERMISSIONS'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Quyền hạn & Phân hệ</span>
        </button>

        <button
          onClick={() => setActiveTab('PASSWORD')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
            activeTab === 'PASSWORD'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Đổi mật khẩu</span>
        </button>
      </div>

      {/* TAB 1: THÔNG TIN CÁ NHÂN */}
      {activeTab === 'INFO' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Chi tiết tài khoản & Liên hệ</h2>
              <p className="text-xs text-slate-500">Cập nhật thông tin đại diện hiển thị trên toàn hệ thống tuyển dụng</p>
            </div>

            {!isEditingInfo ? (
              <button
                type="button"
                onClick={handleStartEditInfo}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors self-start sm:self-auto"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Chỉnh sửa</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 self-start sm:self-auto">
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold">
                  Đang chỉnh sửa
                </span>
                <button
                  type="button"
                  onClick={handleCancelEditInfo}
                  disabled={profileLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Hủy bỏ</span>
                </button>
              </div>
            )}
          </div>

          {profileSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Họ và tên *</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    disabled={!isEditingInfo}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`w-full text-xs pl-9 pr-3 py-2.5 border rounded-xl focus:outline-none ${
                      isEditingInfo
                        ? 'bg-white border-slate-300 text-slate-900 focus:ring-1 focus:ring-indigo-600'
                        : 'bg-slate-50 border-slate-200 text-slate-600 cursor-default'
                    }`}
                    placeholder="Nguyễn Văn A"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email (Tài khoản đăng nhập)</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    disabled
                    value={currentUser?.email || ''}
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Số điện thoại liên hệ</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    disabled={!isEditingInfo}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`w-full text-xs pl-9 pr-3 py-2.5 border rounded-xl focus:outline-none ${
                      isEditingInfo
                        ? 'bg-white border-slate-300 text-slate-900 focus:ring-1 focus:ring-indigo-600'
                        : 'bg-slate-50 border-slate-200 text-slate-600 cursor-default'
                    }`}
                    placeholder="0912345678"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">URL Ảnh đại diện</label>
                <input
                  type="url"
                  disabled={!isEditingInfo}
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className={`w-full text-xs px-3 py-2.5 border rounded-xl focus:outline-none ${
                    isEditingInfo
                      ? 'bg-white border-slate-300 text-slate-900 focus:ring-1 focus:ring-indigo-600'
                      : 'bg-slate-50 border-slate-200 text-slate-600 cursor-default'
                  }`}
                  placeholder="https://example.com/avatar.jpg"
                />
              </div>
            </div>

            {isEditingInfo && (
              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCancelEditInfo}
                  disabled={profileLoading}
                  className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm shadow-indigo-200 transition-colors flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{profileLoading ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: HỒ SƠ NHÂN SỰ CÔNG TY (EMPLOYEE STAFF PROFILE) */}
      {activeTab === 'EMPLOYEE' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-600" />
                <span>Hồ sơ Nhân sự & Hợp đồng lao động</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Dữ liệu nhân sự chính thức của doanh nghiệp quản lý bởi phân hệ HRM</p>
            </div>
            {employeeInfo?.employeeCode ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Nhân viên chính thức ({employeeInfo.employeeCode})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <span>Chưa liên kết hồ sơ nhân viên HRM</span>
              </span>
            )}
          </div>

          {!employeeInfo ? (
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 space-y-1">
              <p className="font-bold text-slate-700">Tài khoản này chưa có hồ sơ nhân sự chính thức trong phân hệ HRM.</p>
              <p>Liên hệ bộ phận Nhân sự (HR) để liên kết mã nhân viên, hợp đồng và thông tin pháp lý nếu cần.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Thẻ công tác */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <span>Vị trí công tác & Phòng ban</span>
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Mã nhân viên:</span>
                    <span className="font-bold text-slate-900 font-mono">{employeeInfo.employeeCode || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Phòng ban:</span>
                    <span className="font-bold text-slate-900">{employeeInfo.department || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Chức vụ / Vị trí:</span>
                    <span className="font-bold text-indigo-700">{employeeInfo.position || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Cấp bậc:</span>
                    <span className="font-bold text-slate-800">{employeeInfo.jobLevel || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Loại hợp đồng:</span>
                    <span className="font-semibold text-slate-800">{employeeInfo.contractType === 'OFFICIAL' ? 'Hợp đồng không xác định thời hạn' : employeeInfo.contractType || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Ngày gia nhập:</span>
                    <span className="font-medium text-slate-800">{employeeInfo.joinDate || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Thẻ hành chính & ngân hàng */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  <span>Thông tin Pháp lý & Trả lương</span>
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Số CCCD / Định danh:</span>
                    <span className="font-medium text-slate-900 font-mono">{employeeInfo.cccd || 'Chưa cập nhật'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Tài khoản ngân hàng:</span>
                    <span className="font-bold text-slate-900 font-mono">{employeeInfo.bankAccount || 'Chưa cập nhật'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Ngân hàng thụ hưởng:</span>
                    <span className="font-medium text-slate-900">{employeeInfo.bankName || 'Chưa cập nhật'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Địa chỉ thường trú:</span>
                    <span className="font-medium text-slate-900 truncate max-w-[200px]">{employeeInfo.address || 'Chưa cập nhật'}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Trạng thái nhân sự:</span>
                    <span className={`inline-flex items-center gap-1 font-bold ${employeeInfo.status === 1 ? 'text-emerald-600' : 'text-slate-500'}`}>
                      <span className={`w-2 h-2 rounded-full ${employeeInfo.status === 1 ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                      {employeeInfo.status === 1 ? 'Đang công tác' : 'Tạm ngưng'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QUYỀN HẠN & PHÂN HỆ RBAC */}
      {activeTab === 'PERMISSIONS' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Quyền hạn & Phân hệ truy cập</h2>
            <p className="text-xs text-slate-500">Các tính năng bạn được phân quyền thao tác theo vai trò <strong>{getRoleDisplayName(currentRole)}</strong></p>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-xs text-indigo-900">
              <p className="font-semibold mb-1">Mô hình phân quyền tinh gọn (4 Roles):</p>
              <p className="text-indigo-700 leading-relaxed">
                Hệ thống chuẩn hóa quy trình theo 4 vai trò độc lập: Quản trị viên (Admin), Chuyên viên Tuyển dụng & Nhân sự (HR), Trưởng bộ phận chuyên môn phỏng vấn (Leader), và Ứng viên (Candidate).
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-500" />
              <span>Danh sách các module bạn có quyền sử dụng ({authorizedModules.length} phân hệ)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {authorizedModules.map(mod => (
                <div key={mod.key} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs text-slate-800">{mod.label}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{mod.description}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                    Đã cấp quyền
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BẢO MẬT & ĐỔI MẬT KHẨU */}
      {activeTab === 'PASSWORD' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Đổi mật khẩu tài khoản</h2>
            <p className="text-xs text-slate-500">Bảo vệ tài khoản an toàn bằng mật khẩu có độ phức tạp cao</p>
          </div>

          {pwdSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{pwdSuccess}</span>
            </div>
          )}

          {pwdError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{pwdError}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu hiện tại *</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-600"
                  placeholder="Nhập mật khẩu hiện tại"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu mới (Tối thiểu 6 ký tự) *</label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-600"
                placeholder="Nhập mật khẩu mới"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Xác nhận mật khẩu mới *</label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-600"
                placeholder="Nhập lại mật khẩu mới"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={pwdLoading}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm shadow-indigo-200 transition-colors flex items-center gap-1.5"
              >
                <KeyRound className="w-4 h-4" />
                <span>{pwdLoading ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default UserProfilePage;
