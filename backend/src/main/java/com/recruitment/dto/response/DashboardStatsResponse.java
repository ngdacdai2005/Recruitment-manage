package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardStatsResponse {
    private long totalJobs;
    private long totalPublishedJobs;
    private long rejectedJobs;
    private long closedJobs;
    private long totalCandidates;
    private long totalApplications;
    private long inProgressApplications;
    private long totalInterviews;
    private long interviewsToday;
    private long totalHired;
    private long rejectedApplications;
    private Map<String, Long> statusBreakdown;
    private Map<String, Long> jobStatusBreakdown;
    private Map<String, Long> sourceBreakdown;
    private List<RecentJobItem> recentJobs;
    private List<TodayInterviewItem> todayInterviews;
    private List<TopPositionItem> topPositions;
    private double conversionRate; // (Hired / Total Applications) * 100

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecentJobItem {
        private Long id;
        private String requestCode;
        private String title;
        private String jobLevel;
        private Integer quantity;
        private long hiredCount;
        private String status;
        private LocalDateTime createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TodayInterviewItem {
        private Long id;
        private Long applicationId;
        private String candidateName;
        private String jobTitle;
        private String interviewerName;
        private LocalDateTime scheduledAt;
        private Integer durationMinutes;
        private String interviewType;
        private String status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopPositionItem {
        private String name;
        private long totalCount;
        private long requestCount;
        private long applicationCount;
    }
}
