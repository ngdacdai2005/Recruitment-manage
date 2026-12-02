package com.recruitment.service;

import com.recruitment.dto.request.ApplyJobRequest;
import com.recruitment.dto.request.ChangeStatusRequest;
import com.recruitment.dto.request.ManualApplicationRequest;
import com.recruitment.dto.response.PageResponse;
import com.recruitment.dto.response.ReviewerResponse;
import com.recruitment.entity.Application;
import com.recruitment.entity.ApplicationHistory;
import com.recruitment.entity.Candidate;
import com.recruitment.entity.Employee;
import com.recruitment.entity.Interview;
import com.recruitment.entity.Job;
import com.recruitment.entity.Role;
import com.recruitment.entity.User;
import com.recruitment.entity.enums.ApplicationStatus;
import com.recruitment.entity.enums.JobStatus;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.ApplicationHistoryRepository;
import com.recruitment.repository.ApplicationRepository;
import com.recruitment.repository.CandidateRepository;
import com.recruitment.repository.EmployeeRepository;
import com.recruitment.repository.InterviewRepository;
import com.recruitment.repository.JobRepository;
import com.recruitment.repository.LeaderInterviewSlotRepository;
import com.recruitment.repository.RoleRepository;
import com.recruitment.repository.UserRepository;
import com.recruitment.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final CandidateRepository candidateRepository;
    private final JobRepository jobRepository;
    private final EmployeeService employeeService;
    private final EmployeeRepository employeeRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final InterviewRepository interviewRepository;
    private final LeaderInterviewSlotRepository leaderSlotRepository;
    private final RealtimePublisher realtimePublisher;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional
    public Application applyJob(Long userId, ApplyJobRequest request) {
        Candidate candidate = candidateRepository.findByUserId(userId)
                .orElseThrow(() -> new AppException("Hồ sơ ứng viên không tồn tại", HttpStatus.NOT_FOUND));

        Job job = ensureJobHasQuota(
                request.getJobId(),
                true,
                "Vị trí này hiện đang không nhận hồ sơ ứng tuyển",
                "Vị trí này đã tuyển đủ số lượng nhân sự"
        );

        if (job.getDeadline() != null && job.getDeadline().isBefore(LocalDate.now())) {
            throw new AppException("Vị trí này đã hết hạn nộp hồ sơ", HttpStatus.BAD_REQUEST);
        }

        validateSafeCvUrl(request.getResumeUrl());

        if (applicationRepository.existsByCandidateIdAndJobId(candidate.getId(), job.getId())) {
            throw new AppException("Bạn đã nộp hồ sơ vào vị trí này rồi. Vui lòng theo dõi trạng thái tại mục Hồ sơ của tôi.", HttpStatus.CONFLICT);
        }

        if (Boolean.TRUE.equals(request.getSaveAsDefault())) {
            if (StringUtils.hasText(request.getFullName())) {
                candidate.setFullName(request.getFullName().trim());
            }
            if (StringUtils.hasText(request.getPhone())) {
                candidate.setPhone(request.getPhone().trim());
            }
            candidate.setCurrentCvUrl(request.getResumeUrl().trim());
            candidate = candidateRepository.save(candidate);

            User candidateUser = candidate.getUser();
            if (candidateUser != null) {
                if (StringUtils.hasText(request.getFullName())) {
                    candidateUser.setFullName(request.getFullName().trim());
                }
                if (StringUtils.hasText(request.getPhone())) {
                    candidateUser.setPhone(request.getPhone().trim());
                }
                userRepository.save(candidateUser);
            }
        }

        Application application = Application.builder()
                .candidate(candidate)
                .job(job)
                .resumeUrl(request.getResumeUrl().trim())
                .resumeFilename(request.getResumeFilename())
                .coverLetter(request.getCoverLetter())
                .expectedSalary(request.getExpectedSalary())
                .availableDate(request.getAvailableDate())
                .source(StringUtils.hasText(request.getSource()) ? request.getSource() : "Website công ty")
                .currentStatus(ApplicationStatus.APPLIED)
                .build();

        Application saved = applicationRepository.save(application);

        // Ghi log lịch sử ban đầu
        ApplicationHistory initialHistory = ApplicationHistory.builder()
                .application(saved)
                .fromStatus(null)
                .toStatus(ApplicationStatus.APPLIED)
                .note("Hồ sơ đã được gửi thành công bởi ứng viên")
                .changedBy(candidate.getUser())
                .build();
        historyRepository.save(initialHistory);

        // Thông báo cho ứng viên và HR/Admin (luôn dùng email đã xác thực của tài khoản ứng viên)
        String recipientEmail = StringUtils.hasText(candidate.getEmail()) ? candidate.getEmail().trim() : candidate.getUser().getEmail();
        String recipientName = StringUtils.hasText(candidate.getFullName()) ? candidate.getFullName().trim() : candidate.getUser().getFullName();
        String applicationCode = buildApplicationCode(saved);

        notificationService.createNotification(
                candidate.getUser(),
                "Đã tiếp nhận hồ sơ ứng tuyển",
                "Hồ sơ ứng tuyển vị trí \"" + job.getTitle() + "\" (" + applicationCode + ") của bạn đã được ghi nhận thành công.",
                "APPLICATION",
                "/candidate/applications"
        );
        notificationService.sendHtmlEmailAsync(
                recipientEmail,
                "[RecruitPro] Cảm ơn bạn đã ứng tuyển - " + job.getTitle() + " (" + applicationCode + ")",
                buildApplicationConfirmationEmailHtml(recipientName, recipientEmail, job, saved, applicationCode)
        );
        notifyHrTeam(
                "Hồ sơ ứng tuyển mới",
                candidate.getFullName() + " vừa nộp hồ sơ ứng tuyển vị trí \"" + job.getTitle() + "\".",
                "APPLICATION",
                "/admin/candidates/" + saved.getId()
        );
        publishApplicationChange(saved, userId, "Hồ sơ ứng tuyển mới: " + candidate.getFullName());

        return saved;
    }

    public List<Application> getCandidateApplications(Long userId) {
        Candidate candidate = candidateRepository.findByUserId(userId)
                .orElseThrow(() -> new AppException("Hồ sơ ứng viên không tồn tại", HttpStatus.NOT_FOUND));
        return applicationRepository.findByCandidateIdOrderByCreatedAtDesc(candidate.getId());
    }

    public List<ApplicationHistory> getApplicationTrackingHistory(Long applicationId, Long currentUserId, boolean isCandidate) {
        if (isCandidate) {
            Application app = getApplicationById(applicationId);
            if (app.getCandidate() == null || app.getCandidate().getUser() == null
                    || !app.getCandidate().getUser().getId().equals(currentUserId)) {
                throw new AppException("Bạn không có quyền xem tiến trình của hồ sơ này", HttpStatus.FORBIDDEN);
            }
        }
        return historyRepository.findByApplicationIdOrderByCreatedAtAsc(applicationId);
    }

    public PageResponse<Application> getAdminApplications(
            Long jobId,
            ApplicationStatus status,
            Long leaderId,
            String source,
            String keyword,
            Pageable pageable,
            CustomUserDetails userDetails
    ) {
        boolean canReadAll = userDetails != null && userDetails.hasPermission("application:read:all");
        Long scopeUserId = (!canReadAll && userDetails != null) ? userDetails.getId() : null;
        Page<Application> page = applicationRepository.searchAdminApplications(jobId, status, leaderId, scopeUserId, source, keyword, pageable);
        return PageResponse.from(page);
    }

    public Application getApplicationByIdScoped(Long id, CustomUserDetails userDetails) {
        Application app = getApplicationById(id);
        boolean canReadAll = userDetails != null && userDetails.hasPermission("application:read:all");
        if (!canReadAll && userDetails != null) {
            Long uid = userDetails.getId();
            boolean isAssignedLeader = app.getAssignedLeader() != null && app.getAssignedLeader().getId().equals(uid);
            boolean isInterviewer = interviewRepository.findByApplicationIdOrderByScheduledAtDesc(id).stream()
                    .anyMatch(i -> i.getInterviewer() != null && i.getInterviewer().getId().equals(uid));
            if (!isAssignedLeader && !isInterviewer) {
                throw new AppException("Bạn không có quyền xem hồ sơ ứng viên chưa được phân công cho mình", HttpStatus.FORBIDDEN);
            }
        }
        return app;
    }

    public Application getApplicationById(Long id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy hồ sơ ứng viên với ID: " + id, HttpStatus.NOT_FOUND));
    }

    @Transactional
    public Application createManualApplication(ManualApplicationRequest req, User currentUser) {
        Job job = ensureJobHasQuota(
                req.getJobId(),
                false,
                "Không thể thêm ứng viên vào yêu cầu tuyển dụng đã đóng hoặc bị từ chối",
                "Yêu cầu tuyển dụng này đã tuyển đủ số lượng chỉ tiêu"
        );

        validateSafeCvUrl(req.getResumeUrl());

        String email = req.getEmail().trim().toLowerCase();
        Candidate candidate = candidateRepository.findByEmail(email).orElse(null);

        if (candidate == null) {
            User candidateUser = userRepository.findByEmail(email).orElse(null);
            if (candidateUser == null) {
                Role candidateRole = roleRepository.findByName("ROLE_CANDIDATE")
                        .orElseThrow(() -> new AppException("Không tìm thấy quyền ROLE_CANDIDATE", HttpStatus.INTERNAL_SERVER_ERROR));
                candidateUser = userRepository.save(User.builder()
                        .email(email)
                        .fullName(req.getFullName().trim())
                        .phone(req.getPhone())
                        .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                        .role(candidateRole)
                        .isActive(true)
                        .build());
            }

            candidate = candidateRepository.findByUserId(candidateUser.getId()).orElse(null);
            if (candidate == null) {
                candidate = candidateRepository.save(Candidate.builder()
                        .user(candidateUser)
                        .fullName(req.getFullName().trim())
                        .email(email)
                        .phone(req.getPhone())
                        .currentCvUrl(req.getResumeUrl())
                        .build());
            }
        }

        if (applicationRepository.existsByCandidateIdAndJobId(candidate.getId(), job.getId())) {
            throw new AppException("Ứng viên này đã có hồ sơ ứng tuyển vào vị trí " + job.getTitle(), HttpStatus.CONFLICT);
        }

        Application application = Application.builder()
                .candidate(candidate)
                .job(job)
                .resumeUrl(req.getResumeUrl())
                .resumeFilename(StringUtils.hasText(req.getResumeFilename()) ? req.getResumeFilename() : "CV_UngVien.pdf")
                .coverLetter(req.getCoverLetter())
                .expectedSalary(req.getExpectedSalary())
                .availableDate(req.getAvailableDate())
                .source(StringUtils.hasText(req.getSource()) ? req.getSource() : "Website công ty")
                .experienceYears(req.getExperienceYears())
                .createdBy(currentUser)
                .currentStatus(ApplicationStatus.APPLIED)
                .build();

        Application saved = applicationRepository.save(application);

        historyRepository.save(ApplicationHistory.builder()
                .application(saved)
                .fromStatus(null)
                .toStatus(ApplicationStatus.APPLIED)
                .note("HR thêm mới hồ sơ ứng viên thủ công" + (currentUser != null ? " (" + currentUser.getFullName() + ")" : ""))
                .changedBy(currentUser)
                .build());

        publishApplicationChange(saved, currentUser != null ? currentUser.getId() : null, "Thêm mới hồ sơ ứng viên: " + saved.getCandidate().getFullName());
        return saved;
    }

    @Transactional
    public void deleteApplication(Long id) {
        Application app = getApplicationById(id);
        List<Long> relatedUsers = collectRelatedUserIds(app);
        applicationRepository.delete(app);
        realtimePublisher.publishToStaff("APPLICATION_UPDATED", id, "DELETED", null, null, relatedUsers);
    }

    public List<ReviewerResponse> getReviewers() {
        List<User> reviewers = userRepository.findActiveUsersByPermissionCodes(
                List.of("application:leader_review")
        );
        return reviewers.stream()
                .filter(u -> Boolean.TRUE.equals(u.getIsActive()))
                .filter(u -> u.getRole() == null || !"CANDIDATE".equalsIgnoreCase(u.getRole().getPortalType()))
                .map(u -> {
                    Employee emp = employeeRepository.findByUserId(u.getId()).orElse(null);
                    return ReviewerResponse.builder()
                            .id(u.getId())
                            .fullName(u.getFullName())
                            .email(u.getEmail())
                            .phone(u.getPhone())
                            .avatarUrl(u.getAvatarUrl())
                            .roleName(u.getRole() != null ? u.getRole().getName() : "ROLE_LEADER")
                            .departmentName(emp != null && emp.getDepartment() != null ? emp.getDepartment().getName() : "Phòng Công Nghệ")
                            .positionName(emp != null && emp.getPosition() != null ? emp.getPosition().getName() : "Team Leader")
                            .build();
                }).toList();
    }

    @Transactional
    public Application assignLeader(Long applicationId, Long leaderId, String note, User currentUser) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn ứng tuyển", HttpStatus.NOT_FOUND));

        ApplicationStatus prevStatus = application.getCurrentStatus();
        if (prevStatus != ApplicationStatus.APPLIED && prevStatus != ApplicationStatus.SENT_TO_LEADER) {
            throw new AppException("Chỉ có thể gửi Leader duyệt CV khi hồ sơ đang ở giai đoạn Mới ứng tuyển hoặc Chờ Leader duyệt (" + prevStatus + ")", HttpStatus.BAD_REQUEST);
        }

        User leader = userRepository.findById(leaderId)
                .orElseThrow(() -> new AppException("Không tìm thấy Leader với ID: " + leaderId, HttpStatus.NOT_FOUND));

        if (!Boolean.TRUE.equals(leader.getIsActive())) {
            throw new AppException("Tài khoản Leader này đang bị khóa", HttpStatus.BAD_REQUEST);
        }
        String leaderRole = leader.getRole() != null ? leader.getRole().getName() : "";
        String leaderPortal = leader.getRole() != null ? leader.getRole().getPortalType() : "";
        if ("ROLE_CANDIDATE".equals(leaderRole) || "ROLE_GUEST".equals(leaderRole) || "CANDIDATE".equalsIgnoreCase(leaderPortal)) {
            throw new AppException("Không thể chỉ định tài khoản Ứng viên làm Leader thẩm định", HttpStatus.BAD_REQUEST);
        }

        application.setAssignedLeader(leader);
        application.setCurrentStatus(ApplicationStatus.SENT_TO_LEADER);

        Application updated = applicationRepository.save(application);

        ApplicationHistory history = ApplicationHistory.builder()
                .application(updated)
                .fromStatus(prevStatus)
                .toStatus(ApplicationStatus.SENT_TO_LEADER)
                .note("Đã chỉ định Leader chuyên môn: " + leader.getFullName() + (StringUtils.hasText(note) ? " - " + note : ""))
                .changedBy(currentUser)
                .build();
        historyRepository.save(history);

        notificationService.createNotification(
                leader,
                "Yêu cầu thẩm định CV mới",
                "HR đã gửi CV của " + application.getCandidate().getFullName()
                        + " cho vị trí \"" + application.getJob().getTitle() + "\" để bạn đánh giá.",
                "APPLICATION",
                "/admin/candidates/" + updated.getId()
        );

        if (application.getCandidate() != null && application.getCandidate().getUser() != null) {
            notificationService.createNotification(
                    application.getCandidate().getUser(),
                    "Hồ sơ đang được thẩm định chuyên môn",
                    "Hồ sơ vị trí \"" + application.getJob().getTitle() + "\" của bạn đã được chuyển tới Trưởng bộ phận chuyên môn xem xét.",
                    "APPLICATION",
                    "/candidate/applications"
            );
        }

        publishApplicationChange(updated, currentUser != null ? currentUser.getId() : null, "Đã chuyển hồ sơ tới Leader thẩm định");
        return updated;
    }

    @Transactional
    public Application leaderReview(Long applicationId, boolean approved, String note, User leader, boolean canReviewAny) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn ứng tuyển", HttpStatus.NOT_FOUND));

        ApplicationStatus fromStatus = application.getCurrentStatus();
        if (fromStatus != ApplicationStatus.SENT_TO_LEADER && fromStatus != ApplicationStatus.SCREENING) {
            throw new AppException("Hồ sơ không ở trạng thái chờ Leader duyệt CV (" + fromStatus + ")", HttpStatus.BAD_REQUEST);
        }

        if (!canReviewAny && leader != null) {
            if (application.getAssignedLeader() == null) {
                throw new AppException("Hồ sơ này chưa được phân công cho Leader thẩm định", HttpStatus.FORBIDDEN);
            }
            if (!application.getAssignedLeader().getId().equals(leader.getId())) {
                throw new AppException("Hồ sơ này đã được phân công cho Leader khác (" + application.getAssignedLeader().getFullName() + ")", HttpStatus.FORBIDDEN);
            }
        }

        ApplicationStatus toStatus = approved ? ApplicationStatus.PENDING_SCHEDULE : ApplicationStatus.REJECTED;

        application.setCurrentStatus(toStatus);
        application.setLeaderReviewNote(note);
        application.setLeaderReviewedAt(LocalDateTime.now());
        if (!approved) {
            application.setRejectionReason(StringUtils.hasText(note) ? note : "Leader đánh giá CV chưa phù hợp tiêu chí chuyên môn");
        }

        Application updated = applicationRepository.save(application);

        ApplicationHistory history = ApplicationHistory.builder()
                .application(updated)
                .fromStatus(fromStatus)
                .toStatus(toStatus)
                .note(approved ? ("Leader duyệt CV ĐẠT: " + (StringUtils.hasText(note) ? note : "Chờ HR lập lịch phỏng vấn")) : ("Leader đánh giá KHÔNG ĐẠT: " + note))
                .rejectionReason(!approved ? application.getRejectionReason() : null)
                .changedBy(leader)
                .build();
        historyRepository.save(history);

        // Thông báo cho Ứng viên
        if (application.getCandidate() != null && application.getCandidate().getUser() != null) {
            notificationService.createNotification(
                    application.getCandidate().getUser(),
                    approved ? "Chúc mừng! CV của bạn đã vượt qua vòng sàng lọc" : "Cập nhật kết quả thẩm định hồ sơ",
                    approved
                            ? "CV ứng tuyển vị trí \"" + application.getJob().getTitle() + "\" đã đạt yêu cầu. HR sẽ sớm sắp xếp lịch phỏng vấn cho bạn."
                            : "Rất tiếc hồ sơ vị trí \"" + application.getJob().getTitle() + "\" chưa phù hợp ở giai đoạn này.",
                    "APPLICATION",
                    "/candidate/applications"
            );
        }

        // Thông báo cho HR
        notifyHrTeam(
                approved ? "Leader đã duyệt ĐẠT CV" : "Leader đánh giá CV chưa đạt",
                "Hồ sơ của " + application.getCandidate().getFullName() + " (" + application.getJob().getTitle() + ") "
                        + (approved ? "đã đạt CV, sẵn sàng lên lịch phỏng vấn." : "đã bị từ chối ở vòng duyệt CV."),
                "APPLICATION",
                "/admin/candidates/" + updated.getId()
        );

        publishApplicationChange(updated, leader != null ? leader.getId() : null,
                approved ? "Leader đã duyệt ĐẠT CV" : "Leader đánh giá CV chưa đạt");
        return updated;
    }

    @Transactional
    public Application transitionStatus(Long applicationId, ChangeStatusRequest request, User adminUser, CustomUserDetails userDetails) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new AppException("Không tìm thấy đơn ứng tuyển", HttpStatus.NOT_FOUND));

        ApplicationStatus fromStatus = application.getCurrentStatus();
        ApplicationStatus toStatus = request.getToStatus();

        if (userDetails != null && fromStatus != toStatus) {
            if (toStatus == ApplicationStatus.OFFER && !userDetails.hasPermission("application:send_offer")) {
                throw new AppException("Bạn không có quyền gửi thư mời nhận việc (application:send_offer)", HttpStatus.FORBIDDEN);
            }
            if (toStatus == ApplicationStatus.HIRED && !userDetails.hasPermission("application:hire")) {
                throw new AppException("Bạn không có quyền chốt tuyển dụng (application:hire)", HttpStatus.FORBIDDEN);
            }
            if (toStatus == ApplicationStatus.REJECTED && !userDetails.hasPermission("application:reject")) {
                throw new AppException("Bạn không có quyền từ chối hồ sơ (application:reject)", HttpStatus.FORBIDDEN);
            }
            if (toStatus != ApplicationStatus.OFFER
                    && toStatus != ApplicationStatus.HIRED
                    && toStatus != ApplicationStatus.REJECTED
                    && !userDetails.hasPermission("application:update_status")) {
                throw new AppException("Bạn không có quyền chuyển trạng thái hồ sơ (application:update_status)", HttpStatus.FORBIDDEN);
            }
        }

        // 1. Chỉ định Leader nếu có
        if (request.getAssignedLeaderId() != null) {
            User leader = userRepository.findById(request.getAssignedLeaderId())
                    .orElseThrow(() -> new AppException("Không tìm thấy Leader với ID: " + request.getAssignedLeaderId(), HttpStatus.NOT_FOUND));
            application.setAssignedLeader(leader);
        }

        // 2. Ghi nhận nhận xét Leader nếu có
        if (StringUtils.hasText(request.getLeaderReviewNote())) {
            application.setLeaderReviewNote(request.getLeaderReviewNote().trim());
            application.setLeaderReviewedAt(LocalDateTime.now());
        }

        if (fromStatus == toStatus) {
            return applicationRepository.save(application);
        }

        // Quy tắc 1: Hồ sơ đã ở trạng thái kết thúc (REJECTED / WITHDRAWN / HIRED) không được chuyển tiếp
        if (fromStatus == ApplicationStatus.REJECTED || fromStatus == ApplicationStatus.WITHDRAWN || fromStatus == ApplicationStatus.HIRED) {
            throw new AppException("Không thể chuyển đổi trạng thái đối với hồ sơ đã kết thúc (" + fromStatus + ")", HttpStatus.BAD_REQUEST);
        }

        // Quy tắc 2: Nếu chuyển sang REJECTED, bắt buộc phải có lý do
        if (toStatus == ApplicationStatus.REJECTED && (request.getRejectionReason() == null || request.getRejectionReason().isBlank())) {
            throw new AppException("Bắt buộc phải ghi nhận lý do từ chối hồ sơ ứng viên", HttpStatus.BAD_REQUEST);
        }

        // Quy tắc 3: Không cho nhảy sang INTERVIEW_SCHEDULED nếu chưa có lịch phỏng vấn
        if (toStatus == ApplicationStatus.INTERVIEW_SCHEDULED) {
            boolean hasInterview = !interviewRepository.findByApplicationIdOrderByScheduledAtDesc(applicationId).isEmpty();
            if (!hasInterview) {
                throw new AppException("Vui lòng tạo lịch phỏng vấn tại mục Lịch phỏng vấn trước khi chuyển sang Chờ phỏng vấn.", HttpStatus.BAD_REQUEST);
            }
        }

        // Quy tắc 3b: Không cho nhảy cóc từ vòng hồ sơ (APPLIED / SENT_TO_LEADER / PENDING_SCHEDULE) sang INTERVIEW_PASSED nếu chưa phỏng vấn
        if (toStatus == ApplicationStatus.INTERVIEW_PASSED
                && fromStatus != ApplicationStatus.INTERVIEW_SCHEDULED
                && fromStatus != ApplicationStatus.INTERVIEW
                && fromStatus != ApplicationStatus.OFFER) {
            boolean hasCompletedOrAnyInterview = !interviewRepository.findByApplicationIdOrderByScheduledAtDesc(applicationId).isEmpty();
            if (!hasCompletedOrAnyInterview) {
                throw new AppException("Ứng viên cần được lập lịch và tham gia phỏng vấn trước khi chuyển sang Đạt phỏng vấn.", HttpStatus.BAD_REQUEST);
            }
        }

        // Quy tắc 4: Chuyển sang OFFER phải đạt phỏng vấn (INTERVIEW_PASSED)
        if (toStatus == ApplicationStatus.OFFER && fromStatus != ApplicationStatus.INTERVIEW_PASSED) {
            throw new AppException("Ứng viên cần đạt phỏng vấn (INTERVIEW_PASSED) trước khi gửi thư mời nhận việc (OFFER).", HttpStatus.BAD_REQUEST);
        }

        // Quy tắc 5: Chuyển sang HIRED phải trải qua INTERVIEW_PASSED hoặc OFFER
        if (toStatus == ApplicationStatus.HIRED && fromStatus != ApplicationStatus.INTERVIEW_PASSED && fromStatus != ApplicationStatus.OFFER) {
            throw new AppException("Ứng viên phải đạt phỏng vấn (INTERVIEW_PASSED) hoặc nhận Offer (OFFER) trước khi chuyển sang Tuyển thành công (HIRED)", HttpStatus.BAD_REQUEST);
        }

        Job lockedJobForHire = null;
        if (toStatus == ApplicationStatus.HIRED && application.getJob() != null) {
            lockedJobForHire = ensureJobHasQuota(
                    application.getJob().getId(),
                    false,
                    "Không thể chốt tuyển dụng khi yêu cầu tuyển dụng đã đóng hoặc bị từ chối",
                    "Yêu cầu tuyển dụng này đã tuyển đủ chỉ tiêu"
            );
            application.setJob(lockedJobForHire);
        }

        // Cập nhật trạng thái
        application.setCurrentStatus(toStatus);
        if (toStatus == ApplicationStatus.REJECTED) {
            application.setRejectionReason(request.getRejectionReason());
        }

        // Quy tắc 6: Tự động hóa tạo Hồ sơ nhân sự khi ứng viên nhận việc (HIRED)
        if (toStatus == ApplicationStatus.HIRED) {
            employeeService.createEmployeeFromApplication(application, adminUser);
        }

        Application updated = applicationRepository.save(application);
        if (toStatus == ApplicationStatus.HIRED && lockedJobForHire != null) {
            handleJobQuotaReachedIfNeeded(lockedJobForHire, adminUser != null ? adminUser.getId() : null);
            updated.setJob(lockedJobForHire);
        }

        // Ghi nhận Audit History
        ApplicationHistory history = ApplicationHistory.builder()
                .application(updated)
                .fromStatus(fromStatus)
                .toStatus(toStatus)
                .note(StringUtils.hasText(request.getNote()) ? request.getNote() : (StringUtils.hasText(request.getLeaderReviewNote()) ? request.getLeaderReviewNote() : null))
                .rejectionReason(request.getRejectionReason())
                .changedBy(adminUser)
                .build();
        historyRepository.save(history);

        // Thông báo cho Candidate khi trạng thái cập nhật
        notifyCandidateOnStatusChange(updated, toStatus, request.getNote());

        publishApplicationChange(updated, adminUser != null ? adminUser.getId() : null, "Cập nhật trạng thái hồ sơ: " + toStatus.name());
        return updated;
    }

    @Transactional
    public Application withdrawApplication(Long applicationId, Long candidateUserId, String reason) {
        Application application = getApplicationById(applicationId);
        if (application.getCandidate() == null || application.getCandidate().getUser() == null
                || !application.getCandidate().getUser().getId().equals(candidateUserId)) {
            throw new AppException("Bạn không có quyền thao tác trên hồ sơ này", HttpStatus.FORBIDDEN);
        }

        ApplicationStatus fromStatus = application.getCurrentStatus();
        if (fromStatus == ApplicationStatus.HIRED || fromStatus == ApplicationStatus.REJECTED || fromStatus == ApplicationStatus.WITHDRAWN) {
            throw new AppException("Không thể rút hồ sơ đã ở trạng thái kết thúc (" + fromStatus + ")", HttpStatus.BAD_REQUEST);
        }

        // Hủy các lịch phỏng vấn đang chờ và giải phóng slot của Leader
        List<Interview> interviews = interviewRepository.findByApplicationIdOrderByScheduledAtDesc(applicationId);
        for (Interview inv : interviews) {
            if ("SCHEDULED".equals(inv.getStatus()) || "RESCHEDULED".equals(inv.getStatus())) {
                inv.setStatus("CANCELLED");
                inv.setNotes((inv.getNotes() != null ? inv.getNotes() + "\n" : "") + "[Ứng viên đã chủ động rút hồ sơ]");
                interviewRepository.save(inv);
                leaderSlotRepository.findByInterviewId(inv.getId()).ifPresent(slot -> {
                    slot.setIsBooked(false);
                    slot.setInterviewId(null);
                    leaderSlotRepository.save(slot);
                });
            }
        }

        application.setCurrentStatus(ApplicationStatus.WITHDRAWN);
        Application updated = applicationRepository.save(application);

        historyRepository.save(ApplicationHistory.builder()
                .application(updated)
                .fromStatus(fromStatus)
                .toStatus(ApplicationStatus.WITHDRAWN)
                .note(StringUtils.hasText(reason) ? "Ứng viên chủ động rút hồ sơ: " + reason.trim() : "Ứng viên chủ động rút hồ sơ")
                .changedBy(application.getCandidate().getUser())
                .build());

        notifyHrTeam(
                "Ứng viên rút hồ sơ",
                application.getCandidate().getFullName() + " đã chủ động rút hồ sơ khỏi vị trí \"" + application.getJob().getTitle() + "\".",
                "APPLICATION",
                "/admin/candidates/" + updated.getId()
        );

        publishApplicationChange(updated, candidateUserId, "Ứng viên đã rút hồ sơ");
        if (!interviews.isEmpty()) {
            realtimePublisher.publishToStaff("INTERVIEW_UPDATED", null, "CANCELLED", null, candidateUserId, List.of(candidateUserId));
            realtimePublisher.publishToStaff("SLOT_UPDATED", null, "RELEASED", null, candidateUserId, null);
        }
        return updated;
    }

    @Transactional
    public Application respondOffer(Long applicationId, Long candidateUserId, boolean accept, String note) {
        Application application = getApplicationById(applicationId);
        if (application.getCandidate() == null || application.getCandidate().getUser() == null
                || !application.getCandidate().getUser().getId().equals(candidateUserId)) {
            throw new AppException("Bạn không có quyền phản hồi Offer cho hồ sơ này", HttpStatus.FORBIDDEN);
        }

        if (application.getCurrentStatus() != ApplicationStatus.OFFER) {
            throw new AppException("Hồ sơ này hiện không ở trạng thái chờ phản hồi Offer.", HttpStatus.BAD_REQUEST);
        }

        User candidateUser = application.getCandidate().getUser();
        ApplicationStatus toStatus = accept ? ApplicationStatus.HIRED : ApplicationStatus.REJECTED;
        String historyNote = accept
                ? "Ứng viên đã CHẤP NHẬN thư mời nhận việc (Offer)" + (StringUtils.hasText(note) ? " - " + note.trim() : "")
                : "Ứng viên đã TỪ CHỐI thư mời nhận việc (Offer)" + (StringUtils.hasText(note) ? " - " + note.trim() : "");

        Job lockedJobForHire = null;
        if (accept && application.getJob() != null) {
            lockedJobForHire = ensureJobHasQuota(
                    application.getJob().getId(),
                    false,
                    "Rất tiếc, vị trí tuyển dụng này đã đóng hoặc không còn hiệu lực.",
                    "Rất tiếc, vị trí này đã tuyển đủ số lượng nhân sự."
            );
            application.setJob(lockedJobForHire);
        }

        application.setCurrentStatus(toStatus);
        if (!accept) {
            application.setRejectionReason(StringUtils.hasText(note) ? note.trim() : "Ứng viên từ chối thư mời nhận việc (Offer)");
        } else {
            employeeService.createEmployeeFromApplication(application, candidateUser);
        }

        Application updated = applicationRepository.save(application);
        if (accept && lockedJobForHire != null) {
            handleJobQuotaReachedIfNeeded(lockedJobForHire, candidateUserId);
            updated.setJob(lockedJobForHire);
        }

        historyRepository.save(ApplicationHistory.builder()
                .application(updated)
                .fromStatus(ApplicationStatus.OFFER)
                .toStatus(toStatus)
                .note(historyNote)
                .rejectionReason(!accept ? application.getRejectionReason() : null)
                .changedBy(candidateUser)
                .build());

        notifyHrTeam(
                accept ? "Ứng viên đã CHẤP NHẬN Offer!" : "Ứng viên từ chối Offer",
                application.getCandidate().getFullName()
                        + (accept ? " đã đồng ý nhận việc vị trí \"" : " đã từ chối Offer vị trí \"")
                        + application.getJob().getTitle() + "\".",
                "APPLICATION",
                "/admin/candidates/" + updated.getId()
        );

        publishApplicationChange(updated, candidateUserId, accept ? "Ứng viên đã chấp nhận Offer" : "Ứng viên đã từ chối Offer");
        return updated;
    }

    private Job ensureJobHasQuota(Long jobId, boolean requirePublished, String invalidStatusMsg, String quotaReachedMsg) {
        Job lockedJob = jobRepository.findByIdForUpdate(jobId)
                .orElseThrow(() -> new AppException("Yêu cầu tuyển dụng không tồn tại", HttpStatus.NOT_FOUND));

        if (requirePublished) {
            if (lockedJob.getStatus() != JobStatus.PUBLISHED) {
                throw new AppException(invalidStatusMsg, HttpStatus.BAD_REQUEST);
            }
        } else if (lockedJob.getStatus() == JobStatus.CLOSED || lockedJob.getStatus() == JobStatus.REJECTED) {
            throw new AppException(invalidStatusMsg, HttpStatus.BAD_REQUEST);
        }

        if (lockedJob.getQuantity() != null && lockedJob.getQuantity() > 0) {
            long hiredForJob = applicationRepository.countByJobIdAndCurrentStatus(lockedJob.getId(), ApplicationStatus.HIRED);
            if (hiredForJob >= lockedJob.getQuantity()) {
                throw new AppException(quotaReachedMsg + " (" + hiredForJob + "/" + lockedJob.getQuantity() + ")", HttpStatus.BAD_REQUEST);
            }
        }
        return lockedJob;
    }

    private void handleJobQuotaReachedIfNeeded(Job lockedJob, Long actorUserId) {
        if (lockedJob == null || lockedJob.getId() == null) return;
        long hiredAfter = applicationRepository.countByJobIdAndCurrentStatus(lockedJob.getId(), ApplicationStatus.HIRED);
        lockedJob.setHiredCount(hiredAfter);

        Integer qty = lockedJob.getQuantity();
        if (qty != null && qty > 0 && hiredAfter >= qty && lockedJob.getStatus() == JobStatus.PUBLISHED) {
            lockedJob.setStatus(JobStatus.CLOSED);
            jobRepository.save(lockedJob);

            long remainingActive = applicationRepository.countByJobIdAndCurrentStatusNotIn(
                    lockedJob.getId(),
                    List.of(ApplicationStatus.HIRED, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN)
            );

            String reqCode = StringUtils.hasText(lockedJob.getRequestCode())
                    ? lockedJob.getRequestCode()
                    : "RR-" + lockedJob.getId();
            String title = "Yêu cầu tuyển dụng đã đủ chỉ tiêu & tự động đóng";
            String content = "Yêu cầu \"" + lockedJob.getTitle() + "\" (" + reqCode + ") đã tuyển đủ "
                    + hiredAfter + "/" + qty + " nhân sự và đã tự động chuyển sang Đóng yêu cầu."
                    + (remainingActive > 0
                    ? " Hiện còn " + remainingActive + " hồ sơ đang xử lý trên quy trình để HR rà soát."
                    : "");

            Set<Long> notifiedIds = new LinkedHashSet<>();
            for (User u : userRepository.findActiveUsersByPermissionCodes(List.of("application:assign_leader", "job:approve"))) {
                if (u.getId() != null && notifiedIds.add(u.getId())) {
                    notificationService.createNotification(u, title, content, "JOB", "/admin/jobs/" + lockedJob.getId());
                }
            }
            if (lockedJob.getCreatedBy() != null && lockedJob.getCreatedBy().getId() != null
                    && notifiedIds.add(lockedJob.getCreatedBy().getId())) {
                notificationService.createNotification(lockedJob.getCreatedBy(), title, content, "JOB", "/admin/jobs/" + lockedJob.getId());
            }

            realtimePublisher.publishToAll(
                    "JOB_UPDATED",
                    lockedJob.getId(),
                    JobStatus.CLOSED.name(),
                    "Yêu cầu \"" + lockedJob.getTitle() + "\" (" + reqCode + ") đã tuyển đủ " + hiredAfter + "/" + qty + " và tự động đóng",
                    actorUserId
            );
        }
    }

    private void publishApplicationChange(Application app, Long actorUserId, String message) {
        if (app == null) return;
        String status = app.getCurrentStatus() != null ? app.getCurrentStatus().name() : null;
        realtimePublisher.publishToStaff(
                "APPLICATION_UPDATED",
                app.getId(),
                status,
                message,
                actorUserId,
                collectRelatedUserIds(app)
        );
    }

    private List<Long> collectRelatedUserIds(Application app) {
        List<Long> ids = new ArrayList<>();
        if (app.getCandidate() != null && app.getCandidate().getUser() != null && app.getCandidate().getUser().getId() != null) {
            ids.add(app.getCandidate().getUser().getId());
        }
        if (app.getAssignedLeader() != null && app.getAssignedLeader().getId() != null) {
            ids.add(app.getAssignedLeader().getId());
        }
        return ids;
    }

    private void notifyCandidateOnStatusChange(Application app, ApplicationStatus toStatus, String note) {
        if (app.getCandidate() == null || app.getCandidate().getUser() == null) return;
        User candidateUser = app.getCandidate().getUser();
        String jobTitle = app.getJob() != null ? app.getJob().getTitle() : "vị trí ứng tuyển";

        String title;
        String content;
        switch (toStatus) {
            case PENDING_SCHEDULE -> {
                title = "CV đã đạt vòng thẩm định";
                content = "Hồ sơ cho vị trí \"" + jobTitle + "\" đã đạt. HR sẽ sắp xếp lịch phỏng vấn cho bạn.";
            }
            case INTERVIEW_PASSED -> {
                title = "Chúc mừng! Bạn đã đạt vòng phỏng vấn";
                content = "Bạn đã vượt qua vòng phỏng vấn cho vị trí \"" + jobTitle + "\". Bộ phận HR sẽ sớm liên hệ trao đổi Offer.";
            }
            case OFFER -> {
                title = "Bạn nhận được Thư mời nhận việc (Offer)!";
                content = "Chúc mừng! Công ty đã gửi Offer cho vị trí \"" + jobTitle + "\". "
                        + (StringUtils.hasText(note) ? note : "Vui lòng truy cập Hồ sơ đã nộp để phản hồi.");
            }
            case HIRED -> {
                title = "Chào mừng bạn gia nhập công ty!";
                content = "Quy trình tuyển dụng vị trí \"" + jobTitle + "\" đã hoàn tất (Trúng tuyển).";
            }
            case REJECTED -> {
                title = "Cập nhật kết quả ứng tuyển";
                content = "Cảm ơn bạn đã ứng tuyển vị trí \"" + jobTitle + "\". Rất tiếc hồ sơ chưa phù hợp ở đợt tuyển dụng này.";
            }
            default -> {
                return;
            }
        }
        notificationService.createNotification(candidateUser, title, content, "APPLICATION", "/candidate/applications");
    }

    private void notifyHrTeam(String title, String content, String type, String linkUrl) {
        List<User> hrUsers = userRepository.findActiveUsersByPermissionCodes(List.of("application:assign_leader", "interview:create"));
        for (User u : hrUsers) {
            notificationService.createNotification(u, title, content, type, linkUrl);
        }
    }

    private void validateSafeCvUrl(String resumeUrl) {
        if (!StringUtils.hasText(resumeUrl)
                || (!resumeUrl.startsWith("/api/v1/files/")
                && !resumeUrl.startsWith("/files/")
                && !resumeUrl.startsWith("http://")
                && !resumeUrl.startsWith("https://"))) {
            throw new AppException("Đường dẫn file CV không hợp lệ", HttpStatus.BAD_REQUEST);
        }
    }

    private String buildApplicationCode(Application app) {
        LocalDate date = app.getCreatedAt() != null ? app.getCreatedAt().toLocalDate() : LocalDate.now();
        String datePart = date.format(DateTimeFormatter.ofPattern("yyMMdd"));
        long idVal = app.getId() != null ? app.getId() : 0L;
        return String.format("CV-%s-%04d", datePart, idVal);
    }

    private String buildApplicationConfirmationEmailHtml(
            String candidateName,
            String candidateEmail,
            Job job,
            Application app,
            String applicationCode
    ) {
        String safeName = HtmlUtils.htmlEscape(candidateName != null ? candidateName : "Ứng viên");
        String safeEmail = HtmlUtils.htmlEscape(candidateEmail != null ? candidateEmail : "");
        String safeJobTitle = HtmlUtils.htmlEscape(job.getTitle() != null ? job.getTitle() : "Vị trí tuyển dụng");
        String safeDept = HtmlUtils.htmlEscape(job.getDepartment() != null && job.getDepartment().getName() != null
                ? job.getDepartment().getName()
                : "Phòng ban chuyên môn");
        String safeCvName = HtmlUtils.htmlEscape(StringUtils.hasText(app.getResumeFilename())
                ? app.getResumeFilename()
                : "CV đính kèm");
        String safeCode = HtmlUtils.htmlEscape(applicationCode);
        String submittedTime = (app.getCreatedAt() != null ? app.getCreatedAt() : LocalDateTime.now())
                .format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        String trackingUrl = (frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173")
                + "/candidate/applications";

        return """
                <div style="font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; padding: 32px 16px; color: #0f172a;">
                  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="height: 5px; background: linear-gradient(90deg, #4f46e5, #7c3aed, #38bdf8);"></div>
                    <div style="padding: 28px 32px;">
                      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: #4f46e5; text-transform: uppercase;">
                        RECRUITPRO · XÁC NHẬN ỨNG TUYỂN
                      </p>
                      <h1 style="margin: 0 0 16px; font-size: 22px; color: #0f172a;">
                        Cảm ơn bạn đã ứng tuyển!
                      </h1>
                      <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Xin chào <strong>%s</strong>,
                      </p>
                      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Cảm ơn bạn đã dành thời gian quan tâm và gửi hồ sơ ứng tuyển tới công ty chúng tôi. Hệ thống xác nhận đã tiếp nhận đầy đủ form thông tin và CV của bạn cho vị trí <strong>%s</strong>.
                      </p>

                      <div style="background: #f5f3ff; border: 1px solid #e0e7ff; border-radius: 12px; padding: 16px 20px; margin-bottom: 22px;">
                        <table style="width: 100%%; border-collapse: collapse; font-size: 13px; color: #334155;">
                          <tr>
                            <td style="padding: 6px 0; color: #64748b; width: 150px;">Mã ứng tuyển:</td>
                            <td style="padding: 6px 0; font-weight: 700; color: #4f46e5;">%s</td>
                          </tr>
                          <tr>
                            <td style="padding: 6px 0; color: #64748b;">Vị trí ứng tuyển:</td>
                            <td style="padding: 6px 0; font-weight: 700; color: #0f172a;">%s</td>
                          </tr>
                          <tr>
                            <td style="padding: 6px 0; color: #64748b;">Phòng ban:</td>
                            <td style="padding: 6px 0;">%s</td>
                          </tr>
                          <tr>
                            <td style="padding: 6px 0; color: #64748b;">Hồ sơ CV đã nhận:</td>
                            <td style="padding: 6px 0;">%s</td>
                          </tr>
                          <tr>
                            <td style="padding: 6px 0; color: #64748b;">Thời gian nộp:</td>
                            <td style="padding: 6px 0;">%s</td>
                          </tr>
                          <tr>
                            <td style="padding: 6px 0; color: #64748b;">Trạng thái hiện tại:</td>
                            <td style="padding: 6px 0; font-weight: 700; color: #059669;">Chờ nhà tuyển dụng xem xét</td>
                          </tr>
                        </table>
                      </div>

                      <p style="margin: 0 0 22px; font-size: 13.5px; line-height: 1.6; color: #475569;">
                        Bộ phận Tuyển dụng sẽ xem xét hồ sơ của bạn trong thời gian sớm nhất và phản hồi trực tiếp qua email <strong>%s</strong> hoặc trên Cổng Ứng Viên.
                      </p>

                      <div style="text-align: center; margin-bottom: 24px;">
                        <a href="%s" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
                          Xem hồ sơ đã nộp →
                        </a>
                      </div>

                      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
                      <p style="margin: 0; font-size: 12px; color: #94a3b8; text-align: center;">
                        Email này được gửi tự động từ Hệ thống Tuyển dụng RecruitPro. Vui lòng không chia sẻ mã ứng tuyển cho người khác.
                      </p>
                    </div>
                  </div>
                </div>
                """.formatted(
                safeName,
                safeJobTitle,
                safeCode,
                safeJobTitle,
                safeDept,
                safeCvName,
                submittedTime,
                safeEmail,
                trackingUrl
        );
    }
}
