package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecruitmentReportResponse {
    private long totalRequests;
    private double hiredRate;
    private long inProgressCandidates;
    private double completionRate;
    private double avgTimeToHireDays;
    private List<MonthlyRequestPoint> monthlyRequests;
    private List<JobEffectivenessItem> jobEffectiveness;
    private List<MonthlyDetailRow> monthlyDetails;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MonthlyRequestPoint {
        private String month; // e.g. 10/2026
        private long count;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JobEffectivenessItem {
        private Long jobId;
        private String jobTitle;
        private long totalCandidates;
        private double passRate;
        private double failRate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MonthlyDetailRow {
        private String monthLabel; // e.g. Tháng 10/2026
        private long requests;
        private long candidates;
        private long cvPassed;
        private long interviews;
        private long hired;
        private double rate;
    }
}
