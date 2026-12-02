package com.recruitment.dto.response;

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
public class WeeklyScheduleDayResponse {
    private Integer dayOfWeek;
    private boolean enabled;
    private List<TimeBlockItem> blocks;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TimeBlockItem {
        private Long id;
        private LocalTime startTime;
        private LocalTime endTime;
    }
}
