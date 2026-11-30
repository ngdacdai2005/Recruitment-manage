import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  X,
  UploadCloud,
  FileText,
  Check,
  AlertCircle,
  Send,
  LogIn,
  UserPlus,
  Mail,
  ArrowRight,
} from 'lucide-react';
import { Job, Application } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { fileApi, applicationApi, candidateApi } from '../../api';

interface ApplyModalProps {
  job: Job;
  isOpen: boolean;
  onClose: () => void;
  onSubmitSuccess: (newApplication: Application) => void;
  existingApplications: Application[];
}

function formatApplicationCode(app: Application | null): string {
  const dateSource = app?.createdAt ? new Date(app.createdAt) : new Date();
  const validDate = Number.isNaN(dateSource.getTime()) ? new Date() : dateSource;
  const yy = String(validDate.getFullYear()).slice(-2);
  const mm = String(validDate.getMonth() + 1).padStart(2, '0');
  const dd = String(validDate.getDate()).padStart(2, '0');
  const idPart = String(app?.id || 1).padStart(4, '0');
  return `CV-${yy}${mm}${dd}-${idPart}`;
}

export const ApplyModal: React.FC<ApplyModalProps> = ({
  job,
  isOpen,
  onClose,
  onSubmitSuccess,
  existingApplications,
}) => {
  const { currentUser, isBackendOnline, setCurrentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [expectedSalary, setExpectedSalary] = useState<string>('');
  const [availableDate, setAvailableDate] = useState<string>('');
  const [coverLetter, setCoverLetter] = useState<string>('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [profileCvUrl, setProfileCvUrl] = useState<string>('');
  const [useProfileCv, setUseProfileCv] = useState<boolean>(false);
  const [profileSnapshot, setProfileSnapshot] = useState<{
    fullName: string;
    phone: string;
    currentCvUrl: string;
  } | null>(null);
  const [saveAsDefault, setSaveAsDefault] = useState<boolean>(false);
  const [userToggledDefault, setUserToggledDefault] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<Application | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setFullName(currentUser?.fullName || '');
    setEmail(currentUser?.email || '');
    setPhone(currentUser?.phone || '');
    setExpectedSalary('');
    setAvailableDate('');
    setCoverLetter('');
    setCvFile(null);
    setFileName('');
    setProfileCvUrl('');
    setUseProfileCv(false);
    setProfileSnapshot(null);
    setSaveAsDefault(false);
    setUserToggledDefault(false);
    setErrorMsg(null);
    setSuccess(false);
    setSubmittedApp(null);
    setSubmittedEmail('');

    if (isBackendOnline && currentUser?.role === 'ROLE_CANDIDATE') {
      candidateApi
        .getMyProfile()
        .then((profile) => {
          if (!profile) return;
          const snapFullName = profile.fullName || currentUser.fullName || '';
          const snapPhone = profile.phone || currentUser.phone || '';
          const snapCvUrl = profile.currentCvUrl || '';
          setProfileSnapshot({
            fullName: snapFullName,
            phone: snapPhone,
            currentCvUrl: snapCvUrl,
          });
          if (snapFullName) setFullName(snapFullName);
          if (profile.email) setEmail(profile.email);
          if (snapPhone) setPhone(snapPhone);
          if (snapCvUrl) {
            setProfileCvUrl(snapCvUrl);
            const raw = snapCvUrl.split('/').pop() || 'CV_MacDinh.pdf';
            const cleaned = raw.includes('_') ? raw.split('_').slice(1).join('_') : raw;
            setFileName(cleaned || raw);
            setUseProfileCv(true);
          }
          // Tự động tick sẵn nếu hồ sơ chưa có SĐT hoặc chưa có CV mặc định
          if (!snapPhone.trim() || !snapCvUrl) {
            setSaveAsDefault(true);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, job.id, currentUser?.id, currentUser?.role, isBackendOnline]);

  const hasChangedDefaultFields = Boolean(
    profileSnapshot &&
      (fullName.trim() !== profileSnapshot.fullName.trim() ||
        phone.trim() !== profileSnapshot.phone.trim() ||
        Boolean(cvFile))
  );

  const isMissingDefaults = Boolean(
    profileSnapshot && (!profileSnapshot.phone.trim() || !profileSnapshot.currentCvUrl)
  );

  useEffect(() => {
    if (!userToggledDefault && (hasChangedDefaultFields || isMissingDefaults)) {
      setSaveAsDefault(true);
    }
  }, [hasChangedDefaultFields, isMissingDefaults, userToggledDefault]);

  if (!isOpen) return null;

  const hasAlreadyApplied = existingApplications.some(
    (app) => app.job?.id === job.id
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg('Dung lượng file CV không được vượt quá 10MB.');
        return;
      }
      setCvFile(file);
      setFileName(file.name);
      setUseProfileCv(false);
      setErrorMsg(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentUser) {
      setErrorMsg('Vui lòng đăng nhập với tài khoản Ứng viên để nộp hồ sơ ứng tuyển.');
      return;
    }

    if (currentUser.role !== 'ROLE_CANDIDATE') {
      setErrorMsg('Bạn đang đăng nhập với vai trò Quản trị viên/HR. Vui lòng đăng nhập tài khoản Ứng viên để ứng tuyển.');
      return;
    }

    if (hasAlreadyApplied) {
      setErrorMsg('Bạn đã nộp hồ sơ vào vị trí này rồi. Vui lòng theo dõi tiến trình tại mục "Hồ sơ đã nộp".');
      return;
    }

    const canUseExisting = useProfileCv && Boolean(profileCvUrl);
    if (!cvFile && !canUseExisting) {
      setErrorMsg('Vui lòng tải lên file CV (PDF hoặc DOCX).');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      let uploadedUrl = canUseExisting ? profileCvUrl : '';
      let uploadedFilename = fileName || 'CV_UngVien.pdf';

      if (cvFile) {
        const uploadRes = await fileApi.uploadCv(cvFile);
        uploadedUrl = uploadRes.fileUrl;
        uploadedFilename = uploadRes.fileName;
      }

      const shouldSaveDefault =
        Boolean(saveAsDefault) && (isMissingDefaults || hasChangedDefaultFields);

      const backendApp = await applicationApi.applyJob({
        jobId: job.id,
        fullName,
        email,
        phone,
        expectedSalary: expectedSalary ? Number(expectedSalary) : undefined,
        availableDate: availableDate || undefined,
        resumeUrl: uploadedUrl,
        resumeFilename: uploadedFilename,
        coverLetter: coverLetter || undefined,
        saveAsDefault: shouldSaveDefault,
      });

      if (shouldSaveDefault) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                fullName: fullName.trim() || prev.fullName,
                phone: phone.trim() || prev.phone,
              }
            : prev
        );
      }

      setSubmittedApp(backendApp);
      setSubmittedEmail(email || backendApp?.candidate?.email || currentUser.email);
      setIsSubmitting(false);
      setSuccess(true);
      onSubmitSuccess(backendApp);
    } catch (err: any) {
      console.error('Apply job error:', err);
      setIsSubmitting(false);
      setErrorMsg(err.message || 'Không thể gửi hồ sơ. Vui lòng kiểm tra kết nối Backend và thử lại.');
    }
  };

  const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
  const applicationCode = formatApplicationCode(submittedApp);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden relative animate-in fade-in duration-200">
        {success && (
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />
        )}

        {/* Header */}
        <div
          className={`px-6 py-5 border-b border-slate-100 flex items-center justify-between ${
            success ? 'bg-white' : 'bg-slate-50'
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              {success ? 'ĐÃ NỘP HỒ SƠ' : 'Nộp hồ sơ ứng tuyển'}
            </div>
            <h3 className="font-extrabold text-base text-slate-900 mt-0.5">{job.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {success ? (
          <div className="px-6 sm:px-10 py-8 text-center space-y-6">
            {/* Check Icon + Heading */}
            <div className="space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-50 ring-8 ring-emerald-50/60 text-emerald-600 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[2.5]" />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-600">
                  HOÀN TẤT
                </div>
                <h4 className="text-2xl font-extrabold text-slate-900">
                  Ứng tuyển thành công!
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                  Cảm ơn bạn đã ứng tuyển. Nhà tuyển dụng đã nhận được hồ sơ và sẽ sớm xem xét thông tin của bạn.
                </p>
              </div>
            </div>

            {/* Email Confirmation Banner */}
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 flex items-center gap-3.5 text-left">
              <div className="w-10 h-10 rounded-xl bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Email xác nhận đã được gửi
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    Đã gửi
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  Tới <span className="font-medium text-slate-700">{submittedEmail}</span> · Vui lòng kiểm tra cả thư rác
                </p>
              </div>
            </div>

            {/* 2 Info Boxes: Application Code & Next Step */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  MÃ ỨNG TUYỂN
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 font-mono">
                  {applicationCode}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  BƯỚC TIẾP THEO
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-900">
                  Chờ nhà tuyển dụng xem xét
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-1 space-y-3">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl font-semibold text-xs text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/candidate/applications');
                  }}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all inline-flex items-center gap-1.5"
                >
                  <span>Xem hồ sơ đã nộp</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                Bạn có thể theo dõi trạng thái hồ sơ bất cứ lúc nào trong mục Hồ sơ đã nộp.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {!currentUser && (
              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-indigo-900">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-indigo-600 shrink-0" />
                  <span>Vui lòng đăng nhập hoặc tạo tài khoản Ứng viên để nộp hồ sơ và theo dõi kết quả phỏng vấn.</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/auth?mode=register&redirect=${redirectTarget}`);
                    }}
                    className="px-3 py-1.5 bg-white border border-indigo-300 text-indigo-700 rounded-xl font-bold hover:bg-indigo-50 shrink-0 flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Đăng ký mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/auth?mode=login&redirect=${redirectTarget}`);
                    }}
                    className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shrink-0 flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Đăng nhập</span>
                  </button>
                </div>
              </div>
            )}

            {hasAlreadyApplied && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-xs text-amber-800">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Cảnh báo:</strong> Bạn đã ứng tuyển vào vị trí này trước đó. Để đảm bảo công bằng trong quy trình tuyển dụng, bạn không thể gửi thêm hồ sơ trùng lặp.
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Personal info fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Nguyễn Văn A"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Địa chỉ Email *</label>
                <input
                  type="email"
                  required
                  disabled
                  value={email}
                  className="w-full px-3.5 py-2 text-xs border border-slate-200 bg-slate-100 text-slate-500 rounded-xl cursor-not-allowed"
                  placeholder="email@example.com"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Số điện thoại liên hệ *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="0912345678"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Mức lương mong muốn (VNĐ/tháng)</label>
                <input
                  type="number"
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="20000000"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Ngày có thể bắt đầu nhận việc</label>
              <input
                type="date"
                value={availableDate}
                onChange={(e) => setAvailableDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {/* CV Upload Area */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Hồ sơ CV (PDF, DOCX - Tối đa 10MB) *
                </label>
                {profileCvUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseProfileCv(true);
                      setCvFile(null);
                      const raw = profileCvUrl.split('/').pop() || 'CV_MacDinh.pdf';
                      const cleaned = raw.includes('_') ? raw.split('_').slice(1).join('_') : raw;
                      setFileName(cleaned || raw);
                    }}
                    className="text-[11px] font-bold text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Dùng CV mặc định trong hồ sơ</span>
                  </button>
                )}
              </div>

              <div className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/40 rounded-2xl p-4 text-center cursor-pointer transition-colors relative">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <div className="flex flex-col items-center gap-1.5 pointer-events-none">
                  <UploadCloud className="w-8 h-8 text-indigo-600" />
                  <div className="text-xs font-semibold text-slate-800">
                    {fileName
                      ? useProfileCv
                        ? `Đang dùng CV mặc định: ${fileName} (bấm để thay file khác)`
                        : `File đã chọn: ${fileName}`
                      : 'Kéo thả file CV vào đây hoặc bấm để duyệt'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Định dạng hỗ trợ: PDF, DOC, DOCX (Dung lượng ≤ 10MB)
                  </div>
                </div>
              </div>
            </div>

            {/* Save as default profile checkbox / indicator */}
            {currentUser?.role === 'ROLE_CANDIDATE' && (
              isMissingDefaults || hasChangedDefaultFields ? (
                <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-indigo-50/40 hover:border-indigo-200 transition-colors">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => {
                      setSaveAsDefault(e.target.checked);
                      setUserToggledDefault(true);
                    }}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-slate-800">
                      Lưu Họ tên, Số điện thoại và CV này làm dữ liệu mặc định trong hồ sơ
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Cập nhật vào Hồ sơ & CV cá nhân để tự động điền cho các lần ứng tuyển sau.
                    </p>
                  </div>
                </label>
              ) : profileSnapshot ? (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-700 font-medium flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Đang sử dụng Họ tên, Số điện thoại và CV mặc định từ hồ sơ cá nhân của bạn.</span>
                </div>
              ) : null
            )}

            {/* Cover letter */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Thư giới thiệu bản thân / Cover Letter (Tùy chọn)</label>
              <textarea
                rows={3}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                placeholder="Chia sẻ ngắn gọn lý do bạn phù hợp với vị trí này..."
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isSubmitting || hasAlreadyApplied}
                className="px-6 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl shadow-md shadow-indigo-200 transition-all flex items-center gap-2"
              >
                {isSubmitting ? (
                  <span>Đang gửi hồ sơ...</span>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Xác nhận nộp hồ sơ</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
