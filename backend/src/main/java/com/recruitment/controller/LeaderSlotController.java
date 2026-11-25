package com.recruitment.controller;

import com.recruitment.dto.request.LeaderSlotRequest;
import com.recruitment.dto.response.ApiResponse;
import com.recruitment.dto.response.LeaderSlotSummaryResponse;
import com.recruitment.entity.LeaderInterviewSlot;
import com.recruitment.security.CustomUserDetails;
import com.recruitment.service.LeaderSlotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/leader-slots")
@RequiredArgsConstructor
@Tag(name = "Leader Interview Slots", description = "Đăng ký khung giờ rảnh phỏng vấn của Leader trong 2 tuần tới")
public class LeaderSlotController {

    private final LeaderSlotService leaderSlotService;

    @GetMapping("/my")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Lấy danh sách khung giờ phỏng vấn đã đăng ký của Leader hiện tại")
    public ResponseEntity<ApiResponse<LeaderSlotSummaryResponse>> getMySlots(
            @RequestParam(required = false) Long leaderId,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean isAdminOrHr = userDetails.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_ADMIN") || a.equals("ROLE_HR") || a.equals("ROLE_SUPER_ADMIN") || a.equals("ROLE_HR_MANAGER"));
        Long targetId = (leaderId != null && isAdminOrHr) ? leaderId : userDetails.getId();
        return ResponseEntity.ok(ApiResponse.ok(leaderSlotService.getMySlots(targetId)));
    }

    @GetMapping("/available")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Lấy các khung giờ còn trống của một Leader để HR đặt lịch phỏng vấn")
    public ResponseEntity<ApiResponse<List<LeaderInterviewSlot>>> getAvailableSlots(
            @RequestParam Long leaderId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(leaderSlotService.getAvailableSlotsForLeader(leaderId)));
    }

    @PostMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Đăng ký khung giờ phỏng vấn mới (trong 2 tuần tới)")
    public ResponseEntity<ApiResponse<LeaderInterviewSlot>> createSlot(
            @Valid @RequestBody LeaderSlotRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        LeaderInterviewSlot created = leaderSlotService.createSlot(userDetails.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Đăng ký khung giờ phỏng vấn thành công", created));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Xóa khung giờ phỏng vấn chưa đặt lịch")
    public ResponseEntity<ApiResponse<Void>> deleteSlot(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean isAdminOrHr = userDetails.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_ADMIN") || a.equals("ROLE_HR") || a.equals("ROLE_SUPER_ADMIN") || a.equals("ROLE_HR_MANAGER"));
        leaderSlotService.deleteSlot(id, userDetails.getId(), isAdminOrHr);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa khung giờ phỏng vấn", null));
    }
}
