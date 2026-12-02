package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaderWeekAvailabilityResponse {
    private LocalDate weekStart;
    private LocalDate weekEnd;
    private double totalHours;
    private long availableSlotCount;
    private long bookedInterviewCount;
    private int utilizationPercent;
    private boolean hasWeeklyScheduleConfigured;
    private List<DayColumn> days;
    private List<WeeklyScheduleDayResponse> weeklySchedules;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DayColumn {
        private LocalDate date;
        private int dayOfWeek; // 1 = Monday ... 7 = Sunday
        private boolean isToday;
        private List<OpenSlotItem> availableSlots;
        private List<BookedInterviewItem> bookedInterviews;
        private List<ExceptionItem> exceptions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OpenSlotItem {
        private LocalTime startTime;
        private LocalTime endTime;
        private String source; // WEEKLY | EXTRA
        private Long exceptionId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookedInterviewItem {
        private Long interviewId;
        private Long applicationId;
        private String candidateName;
        private String jobTitle;
        private LocalDateTime scheduledAt;
        private LocalTime startTime;
        private LocalTime endTime;
        private String interviewType;
        private String status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExceptionItem {
        private Long id;
        private LocalDate exceptionDate;
        private String exceptionType; // AVAILABLE | BUSY
        private LocalTime startTime;
        private LocalTime endTime;
        private Boolean isFullDay;
        private String reason;
    }
}
