package com.recruitment.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyScheduleBulkRequest {

    @Valid
    @NotNull(message = "Danh sách lịch các ngày không được để trống")
    private List<DayScheduleInput> days;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DayScheduleInput {
        @NotNull
        @Min(1)
        @Max(7)
        private Integer dayOfWeek; // 1 = Thứ 2 ... 7 = Chủ nhật

        private boolean enabled;

        @Valid
        private List<TimeBlockInput> blocks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TimeBlockInput {
        @NotNull(message = "Giờ bắt đầu không được để trống")
        private LocalTime startTime;

        @NotNull(message = "Giờ kết thúc không được để trống")
        private LocalTime endTime;
    }
}
