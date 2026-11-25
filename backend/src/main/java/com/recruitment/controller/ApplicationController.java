package com.recruitment.controller;

import com.recruitment.dto.request.ApplyJobRequest;
import com.recruitment.dto.request.ChangeStatusRequest;
import com.recruitment.dto.request.ManualApplicationRequest;
import com.recruitment.dto.response.ApiResponse;
import com.recruitment.dto.response.PageResponse;
import com.recruitment.dto.response.ReviewerResponse;
import com.recruitment.entity.Application;
import com.recruitment.entity.ApplicationHistory;
import com.recruitment.entity.User;
import com.recruitment.entity.enums.ApplicationStatus;
import com.recruitment.repository.UserRepository;
import com.recruitment.security.CustomUserDetails;
import com.recruitment.service.ApplicationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@Tag(name = "Applications & Pipeline", description = "Quy trình ứng tuyển, theo dõi trạng thái hồ sơ & Kanban ATS")
public class ApplicationController {

    private final ApplicationService applicationService;
    private final UserRepository userRepository;

    // --- CANDIDATE PORTAL APIS ---

    @PostMapping("/candidate/applications/apply")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Ứng viên nộp hồ sơ vào vị trí tuyển dụng")
    public ResponseEntity<ApiResponse<Application>> applyJob(
            @Valid @RequestBody ApplyJobRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        Application application = applicationService.applyJob(userDetails.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Ứng tuyển thành công! Nhà tuyển dụng sẽ sớm phản hồi.", application));
    }

    @GetMapping("/candidate/applications/my-applications")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Xem danh sách các đơn đã ứng tuyển của ứng viên đang đăng nhập")
    public ResponseEntity<ApiResponse<List<Application>>> getMyApplications(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        return ResponseEntity.ok(ApiResponse.ok(applicationService.getCandidateApplications(userDetails.getId())));
    }

    @GetMapping("/candidate/applications/{id}/tracking")
    @PreAuthorize("hasAnyAuthority('ROLE_CANDIDATE', 'ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "Xem dòng thời gian tiến độ hồ sơ (Timeline Tracking)")
    public ResponseEntity<ApiResponse<List<ApplicationHistory>>> getApplicationTracking(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean isCandidate = userDetails != null && userDetails.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CANDIDATE".equals(a.getAuthority()));
        Long userId = userDetails != null ? userDetails.getId() : null;
        return ResponseEntity.ok(ApiResponse.ok(applicationService.getApplicationTrackingHistory(id, userId, isCandidate)));
    }

    @PostMapping("/candidate/applications/{id}/withdraw")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Ứng viên chủ động rút hồ sơ ứng tuyển")
    public ResponseEntity<ApiResponse<Application>> withdrawApplication(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        String reason = body != null ? body.get("reason") : null;
        Application updated = applicationService.withdrawApplication(id, userDetails.getId(), reason);
        return ResponseEntity.ok(ApiResponse.ok("Đã rút hồ sơ ứng tuyển thành công", updated));
    }

    @PostMapping("/candidate/applications/{id}/offer-response")
    @PreAuthorize("hasAuthority('ROLE_CANDIDATE')")
    @Operation(summary = "Ứng viên chấp nhận hoặc từ chối thư mời nhận việc (Offer)")
    public ResponseEntity<ApiResponse<Application>> respondOffer(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean accept = Boolean.parseBoolean(String.valueOf(body.get("accept")));
        String note = body.get("note") != null ? body.get("note").toString() : null;
        Application updated = applicationService.respondOffer(id, userDetails.getId(), accept, note);
        return ResponseEntity.ok(ApiResponse.ok(
                accept ? "Chúc mừng! Bạn đã xác nhận nhận việc thành công." : "Đã ghi nhận phản hồi từ chối Offer của bạn.",
                updated));
    }

    // --- ADMIN / HR / LEADER PORTAL APIS ---

    @GetMapping("/admin/applications")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD', 'ROLE_TALENT_SOURCER')")
    @Operation(summary = "Quản lý danh sách ứng viên theo vị trí & lọc trạng thái Pipeline (Kanban Board)")
    public ResponseEntity<ApiResponse<PageResponse<Application>>> getAdminApplications(
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) Long leaderId,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size
    ) {
        Sort sort = "asc".equalsIgnoreCase(sortDir) ? Sort.by("createdAt").ascending() : Sort.by("createdAt").descending();
        Pageable pageable = PageRequest.of(page, size, sort);
        PageResponse<Application> result = applicationService.getAdminApplications(jobId, status, leaderId, source, keyword, pageable);
        return ResponseEntity.ok(ApiResponse.ok(result));
    }

    @GetMapping("/admin/applications/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER', 'ROLE_INTERVIEWER', 'ROLE_DEPARTMENT_HEAD', 'ROLE_TALENT_SOURCER')")
    @Operation(summary = "Xem chi tiết hồ sơ ứng tuyển theo ID")
    public ResponseEntity<ApiResponse<Application>> getAdminApplicationById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(applicationService.getApplicationById(id)));
    }

    @PostMapping("/admin/applications/manual")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "HR thêm mới hồ sơ ứng viên thủ công")
    public ResponseEntity<ApiResponse<Application>> createManualApplication(
            @Valid @RequestBody ManualApplicationRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User currentUser = userRepository.findById(userDetails.getId()).orElse(null);
        Application created = applicationService.createManualApplication(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Thêm mới ứng viên thành công", created));
    }

    @DeleteMapping("/admin/applications/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "Xóa hồ sơ ứng viên")
    public ResponseEntity<ApiResponse<Void>> deleteApplication(@PathVariable Long id) {
        applicationService.deleteApplication(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa hồ sơ ứng viên", null));
    }

    @GetMapping("/admin/applications/reviewers")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Lấy danh sách các Leader / Reviewer để HR chỉ định thẩm định CV")
    public ResponseEntity<ApiResponse<List<ReviewerResponse>>> getReviewers() {
        return ResponseEntity.ok(ApiResponse.ok(applicationService.getReviewers()));
    }

    @PatchMapping("/admin/applications/{id}/assign-leader")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "HR chỉ định Leader phụ trách thẩm định hồ sơ ứng viên")
    public ResponseEntity<ApiResponse<Application>> assignLeader(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        Long leaderId = Long.valueOf(body.get("leaderId").toString());
        String note = body.get("note") != null ? body.get("note").toString() : null;
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        Application updated = applicationService.assignLeader(id, leaderId, note, user);
        return ResponseEntity.ok(ApiResponse.ok("Đã chỉ định Leader thẩm định hồ sơ thành công", updated));
    }

    @PatchMapping("/admin/applications/{id}/leader-review")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "Leader đánh giá và duyệt CV (Đạt -> Chờ HR lập lịch, Không đạt -> Từ chối)")
    public ResponseEntity<ApiResponse<Application>> leaderReview(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        boolean approved = Boolean.parseBoolean(body.get("approved").toString());
        String note = body.get("note") != null ? body.get("note").toString() : null;
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        Application updated = applicationService.leaderReview(id, approved, note, user);
        return ResponseEntity.ok(ApiResponse.ok(approved ? "Đã duyệt CV thành công! Hồ sơ chuyển sang Chờ lập lịch phỏng vấn." : "Đã từ chối CV.", updated));
    }

    @PatchMapping("/admin/applications/{id}/status")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER', 'ROLE_RECRUITER')")
    @Operation(summary = "Chuyển giai đoạn ứng viên trong Pipeline (Kéo thả Kanban / Duyệt vòng)")
    public ResponseEntity<ApiResponse<Application>> updateApplicationStatus(
            @PathVariable Long id,
            @Valid @RequestBody ChangeStatusRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        Application updated = applicationService.transitionStatus(id, request, user);
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái ứng viên thành công", updated));
    }
}
