import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  FileText,
  UploadCloud,
  Plus,
  Trash2,
  CheckCircle,
  Download,
  Sparkles,
  AlertCircle,
  Edit3,
  X,
  Save,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { candidateApi, fileApi } from '@/api';
import { resolveFileUrl } from '@/utils/applicationStatus';

interface ProfileSnapshot {
  fullName: string;
  phone: string;
  address: string;
  headline: string;
  summary: string;
  skills: string[];
}

export const CandidateProfilePage: React.FC = () => {
  const { currentUser, isBackendOnline, setCurrentUser } = useAuth();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [address, setAddress] = useState('');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');

  const [cvUrl, setCvUrl] = useState('');
  const [cvName, setCvName] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<ProfileSnapshot>({
    fullName: currentUser?.fullName || '',
    phone: currentUser?.phone || '',
    address: '',
    headline: '',
    summary: '',
    skills: [],
  });
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setFullName((prev) => prev || currentUser.fullName || '');
      setEmail(currentUser.email || '');
      setPhone((prev) => prev || currentUser.phone || '');
      setSavedSnapshot((prev) => ({
        ...prev,
        fullName: prev.fullName || currentUser.fullName || '',
        phone: prev.phone || currentUser.phone || '',
      }));
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (isBackendOnline && currentUser?.role === 'ROLE_CANDIDATE') {
      candidateApi
        .getMyProfile()
        .then((profile) => {
          if (profile) {
            const loadedFullName = profile.fullName || currentUser.fullName || '';
            const loadedPhone = profile.phone || '';
            const loadedAddress = profile.address || '';
            const loadedHeadline = profile.headline || '';
            const loadedSummary = profile.summary || '';
            const loadedSkills = Array.isArray(profile.skills)
              ? profile.skills.map((s) => s.skillName).filter(Boolean)
              : [];

            setFullName(loadedFullName);
            setEmail(profile.email || currentUser.email || '');
            setPhone(loadedPhone);
            setAddress(loadedAddress);
            setHeadline(loadedHeadline);
            setSummary(loadedSummary);
            setSkills(loadedSkills);
            setSavedSnapshot({
              fullName: loadedFullName,
              phone: loadedPhone,
              address: loadedAddress,
              headline: loadedHeadline,
              summary: loadedSummary,
              skills: loadedSkills,
            });
            setCvUrl(profile.currentCvUrl || '');
            if (profile.currentCvUrl) {
              const rawName = profile.currentCvUrl.split('/').pop() || '';
              const cleaned = rawName.includes('_') ? rawName.split('_').slice(1).join('_') : rawName;
              setCvName(cleaned || 'CV_MacDinh.pdf');
            } else {
              setCvName('');
            }
          }
        })
        .catch((err) => console.warn('Could not fetch candidate profile:', err));
    }
  }, [isBackendOnline, currentUser?.id, currentUser?.role]);

  const handleStartEdit = () => {
    setErrorMsg(null);
    setSavedSuccess(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setFullName(savedSnapshot.fullName);
    setPhone(savedSnapshot.phone);
    setAddress(savedSnapshot.address);
    setHeadline(savedSnapshot.headline);
    setSummary(savedSnapshot.summary);
    setSkills([...savedSnapshot.skills]);
    setNewSkill('');
    setErrorMsg(null);
    setIsEditing(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg('Dung lượng file CV không được vượt quá 10MB.');
        return;
      }
      setErrorMsg(null);
      if (!isBackendOnline) {
        setErrorMsg('Hệ thống máy chủ hiện không khả dụng, không thể tải lên CV.');
        return;
      }
      setIsUploading(true);
      try {
        const res = await fileApi.uploadCv(file);
        await candidateApi.updateCvUrl(res.fileUrl);
        setCvUrl(res.fileUrl);
        setCvName(file.name);
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Tải file CV lên thất bại.');
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleAddSkill = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = newSkill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);
    try {
      if (!isBackendOnline || currentUser?.role !== 'ROLE_CANDIDATE') {
        setErrorMsg('Chỉ tài khoản Ứng viên khi kết nối máy chủ mới có thể lưu hồ sơ.');
        return;
      }
      const updated = await candidateApi.updateProfile({
        fullName,
        phone,
        address,
        headline,
        summary,
        skills,
      });
      if (updated?.fullName) {
        setCurrentUser((prev) => (prev ? { ...prev, fullName: updated.fullName, phone: updated.phone } : prev));
      }
      setSavedSnapshot({
        fullName: updated?.fullName ?? fullName,
        phone: updated?.phone ?? phone,
        address: updated?.address ?? address,
        headline: updated?.headline ?? headline,
        summary: updated?.summary ?? summary,
        skills: [...skills],
      });
      setIsEditing(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu hồ sơ, vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  const resolvedCvUrl = resolveFileUrl(cvUrl);
  const editableInputClass = isEditing
    ? 'w-full px-3.5 py-2 text-xs bg-white border border-slate-300 text-slate-900 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none'
    : 'w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 text-slate-600 rounded-xl cursor-default focus:outline-none';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Hồ Sơ & Quản Lý CV Cá Nhân</h1>
          <p className="text-xs text-slate-500 mt-1">
            Thông tin đầy đủ giúp hồ sơ của bạn nổi bật hơn và tái sử dụng nhanh khi nộp đơn ứng tuyển.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {savedSuccess && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-200 animate-in fade-in">
              <CheckCircle className="w-4 h-4" />
              <span>Đã lưu thay đổi thành công!</span>
            </div>
          )}

          {!isEditing ? (
            <button
              type="button"
              onClick={handleStartEdit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Chỉnh sửa hồ sơ</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold">
                Đang ở chế độ chỉnh sửa
              </span>
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSaving}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Hủy bỏ</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-8">
        {/* 1. CV Upload & Management Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              CV Đính kèm mặc định
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                cvUrl ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50'
              }`}
            >
              {cvUrl ? 'Sẵn sàng ứng tuyển' : 'Chưa tải lên CV'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200 gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto min-w-0">
              <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-800 truncate">
                  {cvName || 'Chưa có file CV mặc định'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {cvUrl
                    ? 'CV mặc định sẽ được gợi ý tự động khi bạn ứng tuyển việc làm mới'
                    : 'Hỗ trợ định dạng PDF, DOC, DOCX (tối đa 10MB)'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              {resolvedCvUrl && (
                <a
                  href={resolvedCvUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xem / Tải CV</span>
                </a>
              )}

              {isEditing && (
                <label className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5">
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{isUploading ? 'Đang tải lên...' : cvUrl ? 'Thay CV mới' : 'Tải CV lên'}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleFileUpload}
                    disabled={isUploading || !isEditing}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {/* 2. Personal Information */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            Thông tin cá nhân
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Họ và tên</label>
              <input
                type="text"
                required
                disabled={!isEditing}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={editableInputClass}
                placeholder="Nguyễn Văn A"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Địa chỉ Email</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full px-3.5 py-2 text-xs border border-slate-200 bg-slate-100 text-slate-500 rounded-xl cursor-not-allowed"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Số điện thoại</label>
              <input
                type="tel"
                disabled={!isEditing}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={editableInputClass}
                placeholder="0912345678"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Địa chỉ hiện tại</label>
              <input
                type="text"
                disabled={!isEditing}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={editableInputClass}
                placeholder="Quận / Thành phố"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700">Tiêu đề hồ sơ (Headline)</label>
              <input
                type="text"
                disabled={!isEditing}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className={editableInputClass}
                placeholder="Ví dụ: Senior Java Backend Developer | Spring Boot"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700">Giới thiệu bản thân (Summary)</label>
              <textarea
                rows={4}
                disabled={!isEditing}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className={editableInputClass}
                placeholder="Tóm tắt kinh nghiệm, thế mạnh và mục tiêu nghề nghiệp của bạn..."
              />
            </div>
          </div>
        </div>

        {/* 3. Skills */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            Kỹ năng chuyên môn
          </h2>

          {skills.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              {isEditing
                ? 'Chưa có kỹ năng nào. Hãy thêm kỹ năng chuyên môn của bạn bên dưới.'
                : 'Chưa cập nhật kỹ năng chuyên môn.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold"
                >
                  <span>{s}</span>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(s)}
                      className="hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}

          {isEditing && (
            <div className="flex items-center gap-2 max-w-sm pt-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="Thêm kỹ năng mới (Docker, CI/CD...)"
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => handleAddSkill()}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>
          )}
        </div>

        {/* Save CTA */}
        {isEditing && (
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={isSaving}
              className="px-5 py-3 rounded-xl font-semibold text-xs text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-all"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-8 py-3 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shadow-md shadow-indigo-200 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
