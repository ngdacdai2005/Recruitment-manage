package com.recruitment.dto.response;

import com.recruitment.entity.LeaderInterviewSlot;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaderSlotSummaryResponse {
    private List<LeaderInterviewSlot> slots;
    private long totalSlots;
    private long upcomingSlots;
    private long daysWithSlots;
}
