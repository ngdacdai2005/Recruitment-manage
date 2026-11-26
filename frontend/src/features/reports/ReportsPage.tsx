import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  CheckCircle2,
  Users,
  BarChart3,
  Download,
  Printer,
  Filter,
} from 'lucide-react';
import { Job, RecruitmentReport } from '@/types';
import { jobApi, reportApi } from '@/api';
import { getToken } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const ReportsPage: React.FC = () => {
  const { currentRole } = useAuth();
  const canExportReport = ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN', 'ROLE_HR', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER'].includes(currentRole || '');
  const [report, setReport] = useState<RecruitmentReport | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [jobId, setJobId] = useState<string>('');

  const fetchReport = useCallback(
    (params?: { fromDate?: string; toDate?: string; jobId?: number }, showSpinner = true) => {
      if (showSpinner) setLoading(true);
      reportApi
        .getRecruitmentReport(params)
        .then((res) => {
          if (res) setReport(res);
        })
        .catch((err) => {
          console.warn('Could not load recruitment report:', err);
          if (showSpinner) setReport(null);
        })
        .finally(() => {
          if (showSpinner) setLoading(false);
        });
    },
    []
  );

  useEffect(() => {
    fetchReport();
    jobApi
      .getAdminJobs({ size: 100 })
      .then((res) => setJobs(res?.content || []))
      .catch(() => setJobs([]));
  }, [fetchReport]);

  useRealtimeEvent(
    ['APPLICATION_UPDATED', 'INTERVIEW_UPDATED', 'JOB_UPDATED', 'VISIBILITY_SYNC'],
    () => {
      fetchReport(
        {
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          jobId: jobId ? Number(jobId) : undefined,
        },
        false
      );
      jobApi
        .getAdminJobs({ size: 100 })
        .then((res) => {
          if (res?.content) setJobs(res.content);
        })
        .catch(() => {});
    }
  );

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    fetchReport({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      jobId: jobId ? Number(jobId) : undefined,
    });
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const url = reportApi.getExportUrl({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        jobId: jobId ? Number(jobId) : undefined,
      });
      const token = getToken();
      const response = await fetch(url, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `bao-cao-tuyen-dung-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.warn('Could not export report:', err);
      alert('Không thể xuất file báo cáo lúc này.');
    } finally {
      setExporting(false);
    }
  };

  const maxMonthlyCount = Math.max(
    1,
    ...(report?.monthlyRequests?.map((m) => m.count) || [1])
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Báo cáo tuyển dụng</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tổng quan hiệu quả tuyển dụng theo thời gian
          </p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          {canExportReport && (
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Đang xuất...' : 'Xuất Excel'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In báo cáo</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleApplyFilter}
        className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-end gap-3 print:hidden"
      >
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Từ ngày
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Đến ngày
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-1 min-w-[200px]">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Vị trí
          </label>
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">Tất cả vị trí</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Lọc</span>
        </button>
      </form>

      {loading ? (
        <div className="min-h-[360px] flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-indigo-600" />
          <p className="text-xs text-slate-500">Đang tổng hợp dữ liệu báo cáo...</p>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tổng yêu cầu
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {report?.totalRequests ?? 0}
                </div>
                <div className="text-[11px] text-slate-400">Tổng số yêu cầu tuyển dụng</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Đã tuyển
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {report?.hiredRate ?? 0}%
                </div>
                <div className="text-[11px] text-slate-400">Tỷ lệ tuyển thành công</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Đang tuyển
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {report?.inProgressCandidates ?? 0}
                </div>
                <div className="text-[11px] text-slate-400">Ứng viên đang xử lý</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tỷ lệ hoàn thành
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {report?.completionRate ?? 0}%
                </div>
                <div className="text-[11px] text-slate-400">
                  Thời gian TB: {report?.avgTimeToHireDays ?? 0} ngày
                </div>
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Monthly Requests Bar Chart */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Yêu cầu theo tháng</h2>
                <span className="text-[11px] text-slate-400">Số lượng yêu cầu tuyển dụng</span>
              </div>

              <div className="h-56 flex items-end gap-2 pt-6 pb-2 border-b border-slate-100">
                {(report?.monthlyRequests || []).map((m) => {
                  const heightPct = m.count > 0 ? Math.max(8, Math.round((m.count / maxMonthlyCount) * 100)) : 0;
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                      {m.count > 0 && (
                        <span className="text-[10px] font-bold text-indigo-700">{m.count}</span>
                      )}
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          className={`w-full max-w-[28px] rounded-t-md transition-all ${
                            m.count > 0 ? 'bg-indigo-600' : 'bg-slate-100 h-1'
                          }`}
                          style={m.count > 0 ? { height: `${heightPct}%` } : undefined}
                        />
                      </div>
                      <span className="text-[9px] text-slate-400 -rotate-12 whitespace-nowrap">
                        {m.month}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Job Effectiveness Stacked Progress Bars */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Hiệu quả theo vị trí</h2>
                <span className="text-[11px] text-slate-400">
                  Tỷ lệ đạt/không đạt theo vị trí tuyển dụng
                </span>
              </div>

              {(report?.jobEffectiveness || []).length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  Chưa có dữ liệu ứng viên theo vị trí trong khoảng thời gian đã chọn.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {report!.jobEffectiveness.map((item) => (
                    <div key={item.jobId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 truncate pr-2">
                          {item.jobTitle}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">
                          {item.totalCandidates}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-rose-100 overflow-hidden flex">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${item.passRate}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>Đạt: {item.passRate}%</span>
                        <span>Không đạt: {item.failRate}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Monthly Detail Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Chi tiết theo tháng</h2>
              <span className="text-[11px] text-slate-400">Tổng hợp dữ liệu tuyển dụng</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Tháng</th>
                    <th className="py-3 px-4 text-center">Yêu cầu</th>
                    <th className="py-3 px-4 text-center">Ứng viên</th>
                    <th className="py-3 px-4 text-center">Đạt CV</th>
                    <th className="py-3 px-4 text-center">Phỏng vấn</th>
                    <th className="py-3 px-4 text-center">Đã tuyển</th>
                    <th className="py-3 px-4 text-center">Tỷ lệ</th>
                    <th className="py-3 px-4">Tiến độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {(report?.monthlyDetails || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        Chưa có số liệu phát sinh trong khoảng thời gian này.
                      </td>
                    </tr>
                  ) : (
                    report!.monthlyDetails.map((row) => (
                      <tr key={row.monthLabel} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-bold text-slate-900">{row.monthLabel}</td>
                        <td className="py-3 px-4 text-center">{row.requests}</td>
                        <td className="py-3 px-4 text-center">{row.candidates}</td>
                        <td className="py-3 px-4 text-center">{row.cvPassed}</td>
                        <td className="py-3 px-4 text-center">{row.interviews}</td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700">
                          {row.hired}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                            {row.rate}%
                          </span>
                        </td>
                        <td className="py-3 px-4 w-40">
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, row.rate)}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReportsPage;
