package com.recruitment.controller;

import com.recruitment.dto.request.EvaluationRequest;
import com.recruitment.dto.request.ScheduleInterviewRequest;
import com.recruitment.dto.response.ApiResponse;
import com.recruitment.entity.Interview;
import com.recruitment.entity.InterviewEvaluation;
import com.recruitment.entity.User;
import com.recruitment.repository.UserRepository;
import com.recruitment.security.CustomUserDetails;
import com.recruitment.service.InterviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@Tag(name = "Interviews & Evaluations", description = "Quản lý lịch phỏng vấn & Phiếu đánh giá chuyên môn")
public class InterviewController {

    private final InterviewService interviewService;
    private final UserRepository userRepository;

    @PostMapping("/admin/interviews")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Lên lịch phỏng vấn cho ứng viên")
    public ResponseEntity<ApiResponse<Interview>> scheduleInterview(
            @Valid @RequestBody ScheduleInterviewRequest req,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User currentUser = userDetails != null ? userRepository.findById(userDetails.getId()).orElse(null) : null;
        Interview saved = interviewService.scheduleInterview(req, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Lên lịch phỏng vấn thành công", saved));
    }

    @PatchMapping("/admin/interviews/{id}/cancel")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Hủy lịch phỏng vấn và giải phóng khung giờ của Leader")
    public ResponseEntity<ApiResponse<Interview>> cancelInterview(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User currentUser = userDetails != null ? userRepository.findById(userDetails.getId()).orElse(null) : null;
        String reason = body != null ? body.get("reason") : null;
        Interview saved = interviewService.cancelInterview(id, reason, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Đã hủy lịch phỏng vấn thành công", saved));
    }

    @PutMapping("/admin/interviews/{id}/reschedule")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Đổi lịch phỏng vấn sang thời gian / người phỏng vấn mới")
    public ResponseEntity<ApiResponse<Interview>> rescheduleInterview(
            @PathVariable Long id,
            @Valid @RequestBody ScheduleInterviewRequest req,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User currentUser = userDetails != null ? userRepository.findById(userDetails.getId()).orElse(null) : null;
        Interview saved = interviewService.rescheduleInterview(id, req, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Đã cập nhật lịch phỏng vấn thành công", saved));
    }

    @GetMapping("/admin/interviews")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Xem danh sách lịch phỏng vấn (Admin/HR/Interviewer)")
    public ResponseEntity<ApiResponse<List<Interview>>> getAdminInterviews(
            @RequestParam(required = false) Long interviewerId,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(ApiResponse.ok(interviewService.getAdminInterviews(interviewerId, search)));
    }

    @GetMapping("/admin/interviews/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Xem chi tiết một buổi phỏng vấn theo ID")
    public ResponseEntity<ApiResponse<Interview>> getInterviewById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(interviewService.getInterviewById(id)));
    }

    @GetMapping("/admin/interviews/application/{applicationId}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD')")
    @Operation(summary = "Lấy lịch sử phỏng vấn theo hồ sơ ứng tuyển")
    public ResponseEntity<ApiResponse<List<Interview>>> getInterviewsByApplication(@PathVariable Long applicationId) {
        return ResponseEntity.ok(ApiResponse.ok(interviewService.getInterviewsByApplication(applicationId)));
    }

    @GetMapping("/candidate/interviews")
    @PreAuthorize("hasAnyAuthority('ROLE_CANDIDATE', 'ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "Ứng viên xem lịch phỏng vấn của mình")
    public ResponseEntity<ApiResponse<List<Interview>>> getCandidateInterviews(@AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.ok(interviewService.getCandidateInterviews(userDetails.getId())));
    }

    @PostMapping("/candidate/interviews/{id}/confirm")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Ứng viên xác nhận tham gia buổi phỏng vấn")
    public ResponseEntity<ApiResponse<Interview>> confirmInterview(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        Interview saved = interviewService.confirmByCandidate(id, userDetails.getId());
        return ResponseEntity.ok(ApiResponse.ok("Đã xác nhận tham gia phỏng vấn", saved));
    }

    @PostMapping("/candidate/interviews/{id}/request-reschedule")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Ứng viên gửi yêu cầu đổi lịch phỏng vấn")
    public ResponseEntity<ApiResponse<Interview>> requestReschedule(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        String reason = body != null ? body.get("reason") : null;
        Interview saved = interviewService.requestRescheduleByCandidate(id, userDetails.getId(), reason);
        return ResponseEntity.ok(ApiResponse.ok("Đã gửi đề xuất đổi lịch cho nhà tuyển dụng", saved));
    }

    @PostMapping("/admin/interviews/{id}/evaluate")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER')")
    @Operation(summary = "Chấm điểm và đánh giá phỏng vấn ứng viên")
    public ResponseEntity<ApiResponse<InterviewEvaluation>> evaluateInterview(
            @PathVariable Long id,
            @Valid @RequestBody EvaluationRequest req,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User evaluator = userRepository.findById(userDetails.getId()).orElse(null);
        InterviewEvaluation saved = interviewService.evaluateInterview(id, req, evaluator);
        return ResponseEntity.ok(ApiResponse.ok("Đã lưu kết quả đánh giá phỏng vấn", saved));
    }
}
