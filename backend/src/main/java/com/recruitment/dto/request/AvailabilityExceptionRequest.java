package com.recruitment.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AvailabilityExceptionRequest {
    @NotNull(message = "Ngày không được để trống")
    private LocalDate exceptionDate;

    @Builder.Default
    private String exceptionType = "AVAILABLE"; // AVAILABLE | BUSY

    @Builder.Default
    private Boolean isFullDay = false;

    private LocalTime startTime;
    private LocalTime endTime;
    private String reason;
}
