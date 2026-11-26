import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  MapPin,
  DollarSign,
  Calendar,
  Trash2,
  ExternalLink,
  Send,
} from 'lucide-react';
import { Application, Job } from '@/types';
import { applicationApi, savedJobApi, SavedJobItem } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';
import { ApplyModal } from '@/components/candidate/ApplyModal';
import { ROUTES } from '@/constants/routes.constants';
import { formatSalaryRange } from '@/utils/applicationStatus';

export const SavedJobsPage: React.FC = () => {
  const { toggleSaveJob, currentUser } = useAuth();
  const [savedJobs, setSavedJobs] = useState<SavedJobItem[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJobToApply, setSelectedJobToApply] = useState<Job | null>(null);

  const loadData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [savedRes, appRes] = await Promise.all([
        savedJobApi.getSavedJobs().catch(() => null),
        currentUser?.role === 'ROLE_CANDIDATE'
          ? applicationApi.getMyApplications().catch(() => null)
          : Promise.resolve([]),
      ]);
      if (Array.isArray(savedRes)) setSavedJobs(savedRes);
      if (Array.isArray(appRes)) setApplications(appRes);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [currentUser?.role]);

  useEffect(() => {
    void loadData(true);
  }, [currentUser?.id, loadData]);

  useRealtimeEvent(
    ['JOB_UPDATED', 'APPLICATION_UPDATED', 'VISIBILITY_SYNC'],
    () => {
      void loadData(false);
    }
  );

  const handleUnsave = async (jobId: number) => {
    await toggleSaveJob(jobId);
    setSavedJobs((prev) => prev.filter((item) => item.job?.id !== jobId));
  };

  const appliedJobIds = new Set(applications.map((a) => a.job?.id).filter(Boolean));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Việc Làm Đã Lưu</h1>
          <p className="text-xs text-slate-500 mt-1">
            Danh sách các vị trí bạn đã đánh dấu quan tâm để theo dõi và ứng tuyển nhanh.
          </p>
        </div>

        <Link
          to={ROUTES.PUBLIC.JOBS}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold self-start sm:self-auto"
        >
          <Briefcase className="w-4 h-4" />
          <span>Khám phá thêm việc làm</span>
        </Link>
      </div>

      {loading ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-xs text-slate-400">
          Đang tải danh sách việc làm đã lưu...
        </div>
      ) : savedJobs.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
          <Bookmark className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800">Bạn chưa lưu vị trí tuyển dụng nào</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Hãy nhấn biểu tượng đánh dấu ở danh sách việc làm để lưu lại những cơ hội phù hợp nhất với bạn.
          </p>
          <div className="pt-2">
            <Link
              to={ROUTES.PUBLIC.JOBS}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold"
            >
              Tìm việc ngay
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {savedJobs.map((item) => {
            const job = item.job;
            if (!job) return null;
            const alreadyApplied = appliedJobIds.has(job.id);
            const isExpired = Boolean(job.deadline && new Date(`${job.deadline}T23:59:59`) < new Date());
            const isClosed = job.status !== 'PUBLISHED' || isExpired;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-indigo-200 transition-colors"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full">
                      {job.department?.name || 'Phòng ban'}
                    </span>
                    <span className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                      {job.jobLevel}
                    </span>
                    {isClosed && (
                      <span className="text-[11px] font-bold bg-rose-50 text-rose-700 px-2.5 py-0.5 rounded-full">
                        Đã đóng tuyển
                      </span>
                    )}
                    {alreadyApplied && (
                      <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full">
                        Đã ứng tuyển
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/jobs/${job.id}`}
                    className="block text-base font-bold text-slate-900 hover:text-indigo-600 transition-colors"
                  >
                    {job.title}
                  </Link>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> {job.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                      <strong className="text-slate-800">
                        {formatSalaryRange(job.salaryMin, job.salaryMax, job.isSalaryNegotiable)}
                      </strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" /> Hạn nộp: {job.deadline}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleUnsave(job.id)}
                    className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Bỏ lưu tin này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <Link
                    to={`/jobs/${job.id}`}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Chi tiết</span>
                  </Link>

                  <button
                    type="button"
                    disabled={alreadyApplied || isClosed}
                    onClick={() => setSelectedJobToApply(job)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{alreadyApplied ? 'Đã nộp đơn' : 'Ứng tuyển'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedJobToApply && (
        <ApplyModal
          job={selectedJobToApply}
          isOpen={Boolean(selectedJobToApply)}
          onClose={() => setSelectedJobToApply(null)}
          onSubmitSuccess={(newApp) => {
            setApplications((prev) => [newApp, ...prev]);
          }}
          existingApplications={applications}
        />
      )}
    </div>
  );
};

export default SavedJobsPage;
