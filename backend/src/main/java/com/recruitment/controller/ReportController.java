package com.recruitment.controller;

import com.recruitment.dto.response.ApiResponse;
import com.recruitment.dto.response.DashboardStatsResponse;
import com.recruitment.dto.response.RecruitmentReportResponse;
import com.recruitment.entity.Application;
import com.recruitment.entity.Interview;
import com.recruitment.entity.Job;
import com.recruitment.entity.enums.ApplicationStatus;
import com.recruitment.entity.enums.JobStatus;
import com.recruitment.repository.ApplicationRepository;
import com.recruitment.repository.CandidateRepository;
import com.recruitment.repository.InterviewRepository;
import com.recruitment.repository.JobRepository;
import com.recruitment.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin/reports")
@RequiredArgsConstructor
@Tag(name = "Reports & Analytics", description = "Báo cáo KPI, Phân tích số liệu tuyển dụng")
public class ReportController {

    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final CandidateRepository candidateRepository;
    private final InterviewRepository interviewRepository;

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('dashboard:read')")
    @Transactional(readOnly = true)
    @Operation(summary = "Lấy dữ liệu thống kê tổng quan cho Admin Dashboard")
    public ResponseEntity<ApiResponse<DashboardStatsResponse>> getDashboardOverview(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        List<Job> allJobs = jobRepository.findAll();
        List<Application> allApps = applicationRepository.findAll();

        long totalJobs = allJobs.size();
        long publishedJobs = allJobs.stream().filter(j -> j.getStatus() == JobStatus.PUBLISHED).count();
        long rejectedJobs = allJobs.stream().filter(j -> j.getStatus() == JobStatus.REJECTED).count();
        long closedJobs = allJobs.stream().filter(j -> j.getStatus() == JobStatus.CLOSED).count();

        Map<String, Long> jobStatusBreakdown = new LinkedHashMap<>();
        for (JobStatus js : JobStatus.values()) {
            jobStatusBreakdown.put(js.name(), allJobs.stream().filter(j -> j.getStatus() == js).count());
        }

        long totalCandidates = candidateRepository.count();
        long totalApplications = allApps.size();
        long totalInterviews = interviewRepository.count();

        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay = today.plusDays(1).atStartOfDay();

        boolean canReadAllInterviews = userDetails != null && userDetails.hasPermission("interview:read:all");
        boolean canReadOwnInterviews = userDetails != null && userDetails.hasPermission("interview:read");

        List<Interview> todayInterviewEntities;
        if (canReadAllInterviews) {
            todayInterviewEntities = interviewRepository.findActiveScheduledBetween(startOfDay, endOfDay);
        } else if (canReadOwnInterviews) {
            todayInterviewEntities = interviewRepository.findActiveScheduledByInterviewerBetween(userDetails.getId(), startOfDay, endOfDay);
        } else {
            todayInterviewEntities = List.of();
        }

        long interviewsToday = todayInterviewEntities.size();
        List<DashboardStatsResponse.TodayInterviewItem> todayInterviews = todayInterviewEntities.stream()
                .map(i -> DashboardStatsResponse.TodayInterviewItem.builder()
                        .id(i.getId())
                        .applicationId(i.getApplication() != null ? i.getApplication().getId() : null)
                        .candidateName(i.getApplication() != null && i.getApplication().getCandidate() != null
                                ? i.getApplication().getCandidate().getFullName() : "Ứng viên")
                        .jobTitle(i.getApplication() != null && i.getApplication().getJob() != null
                                ? i.getApplication().getJob().getTitle() : "")
                        .interviewerName(i.getInterviewer() != null ? i.getInterviewer().getFullName() : "")
                        .scheduledAt(i.getScheduledAt())
                        .durationMinutes(i.getDurationMinutes())
                        .interviewType(i.getInterviewType())
                        .status(i.getStatus())
                        .build())
                .toList();

        Map<String, Long> statusBreakdown = new LinkedHashMap<>();
        for (ApplicationStatus status : ApplicationStatus.values()) {
            statusBreakdown.put(status.name(), allApps.stream().filter(a -> a.getCurrentStatus() == status).count());
        }

        long hiredCount = statusBreakdown.getOrDefault(ApplicationStatus.HIRED.name(), 0L);
        long rejectedApps = statusBreakdown.getOrDefault(ApplicationStatus.REJECTED.name(), 0L);
        long inProgressApps = allApps.stream()
                .filter(a -> a.getCurrentStatus() != ApplicationStatus.HIRED
                        && a.getCurrentStatus() != ApplicationStatus.REJECTED
                        && a.getCurrentStatus() != ApplicationStatus.WITHDRAWN)
                .count();

        Map<String, Long> sourceBreakdown = new LinkedHashMap<>();
        for (String src : List.of("Website công ty", "LinkedIn", "TopCV", "Giới thiệu nội bộ", "Khác")) {
            sourceBreakdown.put(src, 0L);
        }
        for (Application app : allApps) {
            String src = app.getSource() != null && !app.getSource().isBlank() ? app.getSource() : "Website công ty";
            sourceBreakdown.put(src, sourceBreakdown.getOrDefault(src, 0L) + 1);
        }

        Map<Long, Long> appCountByJobId = allApps.stream()
                .filter(a -> a.getJob() != null && a.getJob().getId() != null)
                .collect(Collectors.groupingBy(a -> a.getJob().getId(), Collectors.counting()));

        Map<String, long[]> positionAgg = new LinkedHashMap<>();
        Map<String, String> positionDisplayNames = new LinkedHashMap<>();
        for (Job j : allJobs) {
            String rawName = (j.getPosition() != null && j.getPosition().getName() != null && !j.getPosition().getName().isBlank())
                    ? j.getPosition().getName().trim()
                    : (j.getTitle() != null && !j.getTitle().isBlank() ? j.getTitle().trim() : "Vị trí khác");
            String key = rawName.toLowerCase(Locale.ROOT);
            positionDisplayNames.putIfAbsent(key, rawName);
            long[] acc = positionAgg.computeIfAbsent(key, k -> new long[3]);
            long qty = j.getQuantity() != null && j.getQuantity() > 0 ? j.getQuantity() : 1L;
            acc[0] += qty;
            acc[1] += 1L;
            acc[2] += appCountByJobId.getOrDefault(j.getId(), 0L);
        }

        List<DashboardStatsResponse.TopPositionItem> topPositions = positionAgg.entrySet().stream()
                .map(entry -> DashboardStatsResponse.TopPositionItem.builder()
                        .name(positionDisplayNames.get(entry.getKey()))
                        .totalCount(entry.getValue()[0])
                        .requestCount(entry.getValue()[1])
                        .applicationCount(entry.getValue()[2])
                        .build())
                .sorted(Comparator
                        .comparingLong(DashboardStatsResponse.TopPositionItem::getTotalCount).reversed()
                        .thenComparing(Comparator.comparingLong(DashboardStatsResponse.TopPositionItem::getApplicationCount).reversed()))
                .limit(5)
                .toList();

        List<DashboardStatsResponse.RecentJobItem> recentJobs = allJobs.stream()
                .sorted(Comparator.comparing(Job::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(6)
                .map(j -> DashboardStatsResponse.RecentJobItem.builder()
                        .id(j.getId())
                        .requestCode(j.getRequestCode() != null ? j.getRequestCode() : "RR-" + j.getId())
                        .title(j.getTitle())
                        .jobLevel(j.getJobLevel())
                        .quantity(j.getQuantity() != null ? j.getQuantity() : 1)
                        .hiredCount(applicationRepository.countByJobIdAndCurrentStatus(j.getId(), ApplicationStatus.HIRED))
                        .status(j.getStatus().name())
                        .createdAt(j.getCreatedAt())
                        .build())
                .toList();

        double conversionRate = totalApplications > 0 ? (double) hiredCount / totalApplications * 100 : 0.0;

        DashboardStatsResponse stats = DashboardStatsResponse.builder()
                .totalJobs(totalJobs)
                .totalPublishedJobs(publishedJobs)
                .rejectedJobs(rejectedJobs)
                .closedJobs(closedJobs)
                .totalCandidates(totalCandidates)
                .totalApplications(totalApplications)
                .inProgressApplications(inProgressApps)
                .totalInterviews(totalInterviews)
                .interviewsToday(interviewsToday)
                .totalHired(hiredCount)
                .rejectedApplications(rejectedApps)
                .statusBreakdown(statusBreakdown)
                .jobStatusBreakdown(jobStatusBreakdown)
                .sourceBreakdown(sourceBreakdown)
                .recentJobs(recentJobs)
                .todayInterviews(todayInterviews)
                .topPositions(topPositions)
                .conversionRate(Math.round(conversionRate * 10.0) / 10.0)
                .build();

        return ResponseEntity.ok(ApiResponse.ok(stats));
    }

    @GetMapping("/recruitment")
    @PreAuthorize("hasAuthority('report:read')")
    @Operation(summary = "Lấy báo cáo hiệu quả tuyển dụng theo thời gian và vị trí")
    public ResponseEntity<ApiResponse<RecruitmentReportResponse>> getRecruitmentReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Long jobId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(buildRecruitmentReport(fromDate, toDate, jobId)));
    }

    @GetMapping("/recruitment/export")
    @PreAuthorize("hasAuthority('report:export')")
    @Operation(summary = "Xuất báo cáo tuyển dụng dạng CSV/Excel")
    public ResponseEntity<byte[]> exportRecruitmentReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Long jobId
    ) {
        RecruitmentReportResponse report = buildRecruitmentReport(fromDate, toDate, jobId);
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM for Excel
        sb.append("Tháng,Yêu cầu,Ứng viên,Đạt CV,Phỏng vấn,Đã tuyển,Tỷ lệ (%)\n");
        for (RecruitmentReportResponse.MonthlyDetailRow row : report.getMonthlyDetails()) {
            sb.append(String.format("\"%s\",%d,%d,%d,%d,%d,%.1f\n",
                    row.getMonthLabel(), row.getRequests(), row.getCandidates(),
                    row.getCvPassed(), row.getInterviews(), row.getHired(), row.getRate()));
        }

        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"bao-cao-tuyen-dung.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    private RecruitmentReportResponse buildRecruitmentReport(LocalDate fromDate, LocalDate toDate, Long jobId) {
        LocalDateTime fromDt = fromDate != null ? fromDate.atStartOfDay() : null;
        LocalDateTime toDt = toDate != null ? toDate.plusDays(1).atStartOfDay() : null;

        List<Job> filteredJobs = jobRepository.findAll().stream()
                .filter(j -> jobId == null || Objects.equals(j.getId(), jobId))
                .filter(j -> fromDt == null || (j.getCreatedAt() != null && !j.getCreatedAt().isBefore(fromDt)))
                .filter(j -> toDt == null || (j.getCreatedAt() != null && j.getCreatedAt().isBefore(toDt)))
                .toList();

        List<Application> filteredApps = applicationRepository.findAll().stream()
                .filter(a -> jobId == null || (a.getJob() != null && Objects.equals(a.getJob().getId(), jobId)))
                .filter(a -> fromDt == null || (a.getCreatedAt() != null && !a.getCreatedAt().isBefore(fromDt)))
                .filter(a -> toDt == null || (a.getCreatedAt() != null && a.getCreatedAt().isBefore(toDt)))
                .toList();

        List<Interview> filteredInterviews = interviewRepository.findAll().stream()
                .filter(i -> jobId == null || (i.getApplication() != null && i.getApplication().getJob() != null
                        && Objects.equals(i.getApplication().getJob().getId(), jobId)))
                .filter(i -> fromDt == null || (i.getScheduledAt() != null && !i.getScheduledAt().isBefore(fromDt)))
                .filter(i -> toDt == null || (i.getScheduledAt() != null && i.getScheduledAt().isBefore(toDt)))
                .toList();

        long totalRequests = filteredJobs.size();
        long totalApps = filteredApps.size();
        long hiredApps = filteredApps.stream().filter(a -> a.getCurrentStatus() == ApplicationStatus.HIRED).count();
        long inProgressCandidates = filteredApps.stream()
                .filter(a -> a.getCurrentStatus() != ApplicationStatus.HIRED
                        && a.getCurrentStatus() != ApplicationStatus.REJECTED
                        && a.getCurrentStatus() != ApplicationStatus.WITHDRAWN)
                .count();
        long closedOrFilledRequests = filteredJobs.stream()
                .filter(j -> {
                    if (j.getStatus() == JobStatus.CLOSED) return true;
                    int requiredQty = j.getQuantity() != null && j.getQuantity() > 0 ? j.getQuantity() : 1;
                    long hiredForJob = filteredApps.stream()
                            .filter(a -> a.getJob() != null && Objects.equals(a.getJob().getId(), j.getId())
                                    && a.getCurrentStatus() == ApplicationStatus.HIRED)
                            .count();
                    return hiredForJob >= requiredQty;
                })
                .count();

        double hiredRate = totalApps > 0 ? Math.round((double) hiredApps / totalApps * 1000.0) / 10.0 : 0.0;
        double completionRate = totalRequests > 0 ? Math.round((double) closedOrFilledRequests / totalRequests * 1000.0) / 10.0 : 0.0;

        double avgDays = filteredApps.stream()
                .filter(a -> a.getCurrentStatus() == ApplicationStatus.HIRED && a.getCreatedAt() != null && a.getUpdatedAt() != null)
                .mapToLong(a -> Math.max(1, ChronoUnit.DAYS.between(a.getCreatedAt().toLocalDate(), a.getUpdatedAt().toLocalDate())))
                .average()
                .orElse(0.0);
        avgDays = Math.round(avgDays * 10.0) / 10.0;

        // Build 12-month window ending at current month (or toDate)
        YearMonth endYm = toDate != null ? YearMonth.from(toDate) : YearMonth.now();
        List<YearMonth> months = new ArrayList<>();
        for (int i = 11; i >= 0; i--) {
            months.add(endYm.minusMonths(i));
        }

        DateTimeFormatter ymFmt = DateTimeFormatter.ofPattern("MM/yyyy");
        List<RecruitmentReportResponse.MonthlyRequestPoint> monthlyRequests = new ArrayList<>();
        List<RecruitmentReportResponse.MonthlyDetailRow> monthlyDetails = new ArrayList<>();

        for (YearMonth ym : months) {
            long reqCount = filteredJobs.stream()
                    .filter(j -> j.getCreatedAt() != null && YearMonth.from(j.getCreatedAt()).equals(ym))
                    .count();
            List<Application> mApps = filteredApps.stream()
                    .filter(a -> a.getCreatedAt() != null && YearMonth.from(a.getCreatedAt()).equals(ym))
                    .toList();
            long candCount = mApps.size();
            long cvPassed = mApps.stream()
                    .filter(a -> a.getCurrentStatus() == ApplicationStatus.PENDING_SCHEDULE
                            || a.getCurrentStatus() == ApplicationStatus.INTERVIEW_SCHEDULED
                            || a.getCurrentStatus() == ApplicationStatus.INTERVIEW_PASSED
                            || a.getCurrentStatus() == ApplicationStatus.HIRED
                            || a.getCurrentStatus() == ApplicationStatus.INTERVIEW
                            || a.getCurrentStatus() == ApplicationStatus.OFFER)
                    .count();
            long intCount = filteredInterviews.stream()
                    .filter(i -> i.getScheduledAt() != null && YearMonth.from(i.getScheduledAt()).equals(ym))
                    .count();
            long hiredCount = mApps.stream().filter(a -> a.getCurrentStatus() == ApplicationStatus.HIRED).count();
            double rate = candCount > 0 ? Math.round((double) hiredCount / candCount * 1000.0) / 10.0 : 0.0;

            monthlyRequests.add(RecruitmentReportResponse.MonthlyRequestPoint.builder()
                    .month(ym.format(ymFmt))
                    .count(reqCount)
                    .build());

            if (reqCount > 0 || candCount > 0 || intCount > 0) {
                monthlyDetails.add(RecruitmentReportResponse.MonthlyDetailRow.builder()
                        .monthLabel("Tháng " + ym.format(ymFmt))
                        .requests(reqCount)
                        .candidates(candCount)
                        .cvPassed(cvPassed)
                        .interviews(intCount)
                        .hired(hiredCount)
                        .rate(rate)
                        .build());
            }
        }
        Collections.reverse(monthlyDetails);

        // Effectiveness per job
        Map<Long, List<Application>> appsByJob = filteredApps.stream()
                .filter(a -> a.getJob() != null)
                .collect(Collectors.groupingBy(a -> a.getJob().getId()));

        List<RecruitmentReportResponse.JobEffectivenessItem> jobEffectiveness = appsByJob.entrySet().stream()
                .map(entry -> {
                    List<Application> list = entry.getValue();
                    String title = list.get(0).getJob().getTitle();
                    long total = list.size();
                    long pass = list.stream().filter(a ->
                            a.getCurrentStatus() == ApplicationStatus.INTERVIEW_PASSED
                                    || a.getCurrentStatus() == ApplicationStatus.OFFER
                                    || a.getCurrentStatus() == ApplicationStatus.HIRED
                    ).count();
                    long fail = list.stream().filter(a -> a.getCurrentStatus() == ApplicationStatus.REJECTED).count();
                    long decided = pass + fail;
                    double passRate = decided > 0 ? Math.round((double) pass / decided * 100.0) : 0;
                    double failRate = decided > 0 ? 100.0 - passRate : 0;
                    return RecruitmentReportResponse.JobEffectivenessItem.builder()
                            .jobId(entry.getKey())
                            .jobTitle(title)
                            .totalCandidates(total)
                            .passRate(passRate)
                            .failRate(failRate)
                            .build();
                })
                .sorted(Comparator.comparingLong(RecruitmentReportResponse.JobEffectivenessItem::getTotalCandidates).reversed())
                .limit(8)
                .toList();

        return RecruitmentReportResponse.builder()
                .totalRequests(totalRequests)
                .hiredRate(hiredRate)
                .inProgressCandidates(inProgressCandidates)
                .completionRate(completionRate)
                .avgTimeToHireDays(avgDays)
                .monthlyRequests(monthlyRequests)
                .jobEffectiveness(jobEffectiveness)
                .monthlyDetails(monthlyDetails)
                .build();
    }
}
