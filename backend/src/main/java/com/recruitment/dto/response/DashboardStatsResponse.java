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
}
