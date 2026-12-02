package com.recruitment.controller;

import com.recruitment.dto.request.AvailabilityExceptionRequest;
import com.recruitment.dto.request.LeaderSlotRequest;
import com.recruitment.dto.request.WeeklyScheduleBulkRequest;
import com.recruitment.dto.response.ApiResponse;
import com.recruitment.dto.response.AvailableSlotResponse;
import com.recruitment.dto.response.LeaderWeekAvailabilityResponse;
import com.recruitment.dto.response.WeeklyScheduleDayResponse;
import com.recruitment.entity.LeaderAvailabilityException;
import com.recruitment.security.CustomUserDetails;
import com.recruitment.service.LeaderSlotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/admin/leader-slots")
@RequiredArgsConstructor
@Tag(name = "Leader Interview Slots", description = "Lịch làm việc mặc định theo tuần & ngoại lệ phỏng vấn của Leader")
public class LeaderSlotController {

    private final LeaderSlotService leaderSlotService;

    @GetMapping("/my")
    @PreAuthorize("hasAnyAuthority('leader_slot:read:my', 'leader_slot:read:available')")
    @Operation(summary = "Lấy lịch rảnh trong tuần của Leader (bao gồm lịch mặc định, ngoại lệ và lịch đã đặt)")
    public ResponseEntity<ApiResponse<LeaderWeekAvailabilityResponse>> getMyWeekAvailability(
            @RequestParam(required = false) Long leaderId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean canViewOthers = userDetails.hasPermission("leader_slot:read:available")
                || userDetails.hasPermission("interview:create");
        Long targetId = (leaderId != null && canViewOthers) ? leaderId : userDetails.getId();
        return ResponseEntity.ok(ApiResponse.ok(leaderSlotService.getWeekAvailability(targetId, weekStart)));
    }

    @GetMapping("/available")
    @PreAuthorize("hasAuthority('leader_slot:read:available')")
    @Operation(summary = "Lấy các khoảng giờ rảnh thực tế của Leader trong 14 ngày tới để HR đặt lịch")
    public ResponseEntity<ApiResponse<List<AvailableSlotResponse>>> getAvailableSlots(
            @RequestParam Long leaderId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(leaderSlotService.getAvailableSlotsForLeader(leaderId)));
    }

    @GetMapping("/weekly-schedule")
    @PreAuthorize("hasAnyAuthority('leader_slot:read:my', 'leader_slot:read:available')")
    @Operation(summary = "Lấy cấu hình lịch làm việc mặc định theo tuần của Leader")
    public ResponseEntity<ApiResponse<List<WeeklyScheduleDayResponse>>> getWeeklySchedule(
            @RequestParam(required = false) Long leaderId,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean canViewOthers = userDetails.hasPermission("leader_slot:read:available");
        Long targetId = (leaderId != null && canViewOthers) ? leaderId : userDetails.getId();
        return ResponseEntity.ok(ApiResponse.ok(leaderSlotService.getWeeklySchedule(targetId)));
    }

    @PutMapping("/weekly-schedule")
    @PreAuthorize("hasAuthority('leader_slot:create')")
    @Operation(summary = "Lưu cấu hình lịch làm việc mặc định hàng tuần (Thứ 2 - Chủ nhật)")
    public ResponseEntity<ApiResponse<List<WeeklyScheduleDayResponse>>> saveWeeklySchedule(
            @Valid @RequestBody WeeklyScheduleBulkRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        List<WeeklyScheduleDayResponse> saved = leaderSlotService.saveWeeklySchedule(userDetails.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Đã lưu lịch làm việc mặc định hàng tuần", saved));
    }

    @PostMapping("/exceptions")
    @PreAuthorize("hasAuthority('leader_slot:create')")
    @Operation(summary = "Thêm ngoại lệ cho ngày cụ thể (bổ sung giờ rảnh hoặc báo bận/nghỉ)")
    public ResponseEntity<ApiResponse<LeaderAvailabilityException>> createException(
            @Valid @RequestBody AvailabilityExceptionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        LeaderAvailabilityException created = leaderSlotService.createException(userDetails.getId(), request);
        String msg = "BUSY".equals(created.getExceptionType())
                ? "Đã ghi nhận lịch bận / nghỉ phép"
                : "Đã thêm khung giờ rảnh bổ sung";
        return ResponseEntity.ok(ApiResponse.ok(msg, created));
    }

    @DeleteMapping("/exceptions/{id}")
    @PreAuthorize("hasAnyAuthority('leader_slot:delete', 'leader_slot:delete:any')")
    @Operation(summary = "Xóa ngoại lệ ngày cụ thể")
    public ResponseEntity<ApiResponse<Void>> deleteException(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean canDeleteAny = userDetails != null && userDetails.hasPermission("leader_slot:delete:any");
        leaderSlotService.deleteException(id, userDetails.getId(), canDeleteAny);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa ngoại lệ khỏi lịch", null));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('leader_slot:create')")
    @Operation(summary = "Thêm khung giờ rảnh cho một ngày cụ thể")
    public ResponseEntity<ApiResponse<LeaderAvailabilityException>> createSlot(
            @Valid @RequestBody LeaderSlotRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        LeaderAvailabilityException created = leaderSlotService.createLegacySlotAsException(userDetails.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Đăng ký khung giờ rảnh thành công", created));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('leader_slot:delete', 'leader_slot:delete:any')")
    @Operation(summary = "Xóa khung giờ rảnh / ngoại lệ chưa đặt lịch")
    public ResponseEntity<ApiResponse<Void>> deleteSlot(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean canDeleteAny = userDetails != null && userDetails.hasPermission("leader_slot:delete:any");
        leaderSlotService.deleteException(id, userDetails.getId(), canDeleteAny);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa khung giờ phỏng vấn", null));
    }
}
