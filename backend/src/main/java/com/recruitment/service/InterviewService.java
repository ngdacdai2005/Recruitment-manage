package com.recruitment.service;

import com.recruitment.dto.request.EvaluationRequest;
import com.recruitment.dto.request.ScheduleInterviewRequest;
import com.recruitment.entity.Application;
import com.recruitment.entity.ApplicationHistory;
import com.recruitment.entity.Interview;
import com.recruitment.entity.InterviewEvaluation;
import com.recruitment.entity.LeaderInterviewSlot;
import com.recruitment.entity.User;
import com.recruitment.entity.enums.ApplicationStatus;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.ApplicationHistoryRepository;
import com.recruitment.repository.ApplicationRepository;
import com.recruitment.repository.InterviewEvaluationRepository;
import com.recruitment.repository.InterviewRepository;
import com.recruitment.repository.LeaderInterviewSlotRepository;
import com.recruitment.repository.UserRepository;
import com.recruitment.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class InterviewService {

    private static final DateTimeFormatter VI_DT_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final InterviewRepository interviewRepository;
    private final InterviewEvaluationRepository evaluationRepository;
    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final LeaderInterviewSlotRepository leaderSlotRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RealtimePublisher realtimePublisher;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional
    public Interview scheduleInterview(ScheduleInterviewRequest req, User currentUser) {
        Application app = applicationRepository.findById(req.getApplicationId())
                .orElseThrow(() -> new AppException("Đơn ứng tuyển không tồn tại", HttpStatus.NOT_FOUND));

        ApplicationStatus currentStatus = app.getCurrentStatus();
        if (currentStatus == ApplicationStatus.REJECTED
                || currentStatus == ApplicationStatus.WITHDRAWN
                || currentStatus == ApplicationStatus.HIRED) {
            throw new AppException("Không thể lên lịch phỏng vấn cho hồ sơ ở trạng thái " + currentStatus, HttpStatus.BAD_REQUEST);
        }

        User interviewer = userRepository.findById(req.getInterviewerId())
                .orElseThrow(() -> new AppException("Interviewer không tồn tại", HttpStatus.NOT_FOUND));

        if (!Boolean.TRUE.equals(interviewer.getIsActive())) {
            throw new AppException("Người phỏng vấn này đang bị khóa tài khoản", HttpStatus.BAD_REQUEST);
        }

        if (req.getScheduledAt() == null || req.getScheduledAt().isBefore(LocalDateTime.now())) {
            throw new AppException("Không thể lên lịch phỏng vấn trong quá khứ", HttpStatus.BAD_REQUEST);
        }

        int duration = req.getDurationMinutes() != null ? req.getDurationMinutes() : 60;
        if (duration < 15 || duration > 480) {
            throw new AppException("Thời lượng phỏng vấn phải từ 15 đến 480 phút", HttpStatus.BAD_REQUEST);
        }

        validateNoInterviewerOverlap(interviewer.getId(), req.getScheduledAt(), duration, null);
        validateNoCandidateOverlap(app, req.getScheduledAt(), duration, null);

        LeaderInterviewSlot bookedSlot = null;
        if (req.getSlotId() != null) {
            bookedSlot = leaderSlotRepository.findById(req.getSlotId())
                    .orElseThrow(() -> new AppException("Khung giờ Leader không tồn tại", HttpStatus.NOT_FOUND));
            if (!bookedSlot.getLeader().getId().equals(interviewer.getId())) {
                throw new AppException("Khung giờ đã chọn không thuộc về người phỏng vấn này", HttpStatus.BAD_REQUEST);
            }
            if (Boolean.TRUE.equals(bookedSlot.getIsBooked())) {
                throw new AppException("Khung giờ này đã được đặt lịch trước đó", HttpStatus.CONFLICT);
            }
            validateTimeWithinSlot(bookedSlot, req.getScheduledAt(), duration);
        }

        Interview interview = Interview.builder()
                .application(app)
                .interviewer(interviewer)
                .scheduledAt(req.getScheduledAt())
                .durationMinutes(duration)
                .interviewType(req.getInterviewType() != null ? req.getInterviewType() : "ONLINE")
                .locationOrLink(req.getLocationOrLink())
                .notes(req.getNotes())
                .status("SCHEDULED")
                .build();

        Interview saved = interviewRepository.save(interview);

        if (bookedSlot != null) {
            bookedSlot.setIsBooked(true);
            bookedSlot.setInterviewId(saved.getId());
            leaderSlotRepository.save(bookedSlot);
        }

        if (currentStatus == ApplicationStatus.APPLIED
                || currentStatus == ApplicationStatus.SENT_TO_LEADER
                || currentStatus == ApplicationStatus.SCREENING
                || currentStatus == ApplicationStatus.PENDING_SCHEDULE) {
            app.setCurrentStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
            applicationRepository.save(app);

            historyRepository.save(ApplicationHistory.builder()
                    .application(app)
                    .fromStatus(currentStatus)
                    .toStatus(ApplicationStatus.INTERVIEW_SCHEDULED)
                    .note("Đã lên lịch phỏng vấn (" + saved.getInterviewType() + ") vào " + saved.getScheduledAt().format(VI_DT_FMT) + " với " + interviewer.getFullName())
                    .changedBy(currentUser)
                    .build());
        }

        // Thông báo cho Candidate & Interviewer
        if (app.getCandidate() != null && app.getCandidate().getUser() != null) {
            notificationService.createNotification(
                    app.getCandidate().getUser(),
                    "Lịch phỏng vấn mới",
                    "Bạn có lịch phỏng vấn (" + saved.getInterviewType() + ") cho vị trí \""
                            + app.getJob().getTitle() + "\" vào lúc " + saved.getScheduledAt().format(VI_DT_FMT) + ".",
                    "INTERVIEW",
                    "/candidate/interviews"
            );
            notificationService.sendEmailAsync(
                    app.getCandidate().getEmail(),
                    "[RecruitPro] Thư mời phỏng vấn - " + app.getJob().getTitle(),
                    "Xin chào " + app.getCandidate().getFullName() + ",\n\nBạn có lịch phỏng vấn (" + saved.getInterviewType() + ") vào lúc "
                            + saved.getScheduledAt().format(VI_DT_FMT) + ".\nNgười phỏng vấn: " + interviewer.getFullName()
                            + "\nĐịa điểm / Link: " + saved.getLocationOrLink() + "\n\nVui lòng xác nhận trên Cổng Ứng Viên."
            );
        }

        notificationService.createNotification(
                interviewer,
                "Lịch phỏng vấn mới được phân công",
                "Bạn được phân công phỏng vấn ứng viên " + app.getCandidate().getFullName()
                        + " (" + app.getJob().getTitle() + ") vào lúc " + saved.getScheduledAt().format(VI_DT_FMT) + ".",
                "INTERVIEW",
                "/admin/interviews/" + saved.getId()
        );

        Long actorId = currentUser != null ? currentUser.getId() : null;
        publishInterviewChange(saved, actorId, "Đã lên lịch phỏng vấn mới");
        publishApplicationSync(app, actorId);
        if (bookedSlot != null) {
            realtimePublisher.publishToStaff("SLOT_UPDATED", bookedSlot.getId(), "BOOKED", null, actorId, List.of(interviewer.getId()));
        }

        return saved;
    }

    @Transactional
    public Interview cancelInterview(Long interviewId, String reason, User currentUser, boolean canCancelAny) {
        Interview interview = getInterviewById(interviewId);
        if (!canCancelAny && currentUser != null) {
            if (interview.getInterviewer() == null || !interview.getInterviewer().getId().equals(currentUser.getId())) {
                throw new AppException("Bạn chỉ có thể hủy buổi phỏng vấn do chính mình phụ trách", HttpStatus.FORBIDDEN);
            }
        }
        if ("COMPLETED".equals(interview.getStatus()) || "CANCELLED".equals(interview.getStatus())) {
            throw new AppException("Không thể hủy lịch phỏng vấn đã hoàn thành hoặc đã hủy trước đó.", HttpStatus.BAD_REQUEST);
        }

        interview.setStatus("CANCELLED");
        if (StringUtils.hasText(reason)) {
            interview.setNotes((StringUtils.hasText(interview.getNotes()) ? interview.getNotes() + "\n" : "")
                    + "[Lý do hủy]: " + reason.trim());
        }
        Interview saved = interviewRepository.save(interview);

        // Giải phóng slot của Leader nếu có
        leaderSlotRepository.findByInterviewId(interviewId).ifPresent(slot -> {
            slot.setIsBooked(false);
            slot.setInterviewId(null);
            leaderSlotRepository.save(slot);
        });

        Application app = interview.getApplication();
        boolean hasOtherActiveInterview = interviewRepository.findByApplicationIdOrderByScheduledAtDesc(app.getId()).stream()
                .anyMatch(i -> !i.getId().equals(interviewId)
                        && ("SCHEDULED".equals(i.getStatus()) || "RESCHEDULED".equals(i.getStatus())));

        if (!hasOtherActiveInterview && (app.getCurrentStatus() == ApplicationStatus.INTERVIEW_SCHEDULED
                || app.getCurrentStatus() == ApplicationStatus.INTERVIEW)) {
            ApplicationStatus prev = app.getCurrentStatus();
            app.setCurrentStatus(ApplicationStatus.PENDING_SCHEDULE);
            applicationRepository.save(app);

            historyRepository.save(ApplicationHistory.builder()
                    .application(app)
                    .fromStatus(prev)
                    .toStatus(ApplicationStatus.PENDING_SCHEDULE)
                    .note("Đã hủy lịch phỏng vấn" + (StringUtils.hasText(reason) ? ": " + reason.trim() : ". Chờ sắp xếp lại."))
                    .changedBy(currentUser)
                    .build());
        }

        if (app.getCandidate() != null && app.getCandidate().getUser() != null) {
            notificationService.createNotification(
                    app.getCandidate().getUser(),
                    "Lịch phỏng vấn đã bị hủy",
                    "Buổi phỏng vấn vị trí \"" + app.getJob().getTitle() + "\" vào lúc "
                            + interview.getScheduledAt().format(VI_DT_FMT) + " đã được hủy."
                            + (StringUtils.hasText(reason) ? " Lý do: " + reason.trim() : ""),
                    "INTERVIEW",
                    "/candidate/interviews"
            );
        }
        if (interview.getInterviewer() != null) {
            notificationService.createNotification(
                    interview.getInterviewer(),
                    "Lịch phỏng vấn đã bị hủy",
                    "Buổi phỏng vấn với " + app.getCandidate().getFullName() + " vào lúc "
                            + interview.getScheduledAt().format(VI_DT_FMT) + " đã bị hủy.",
                    "INTERVIEW",
                    "/admin/interviews/" + interview.getId()
            );
        }

        Long actorId = currentUser != null ? currentUser.getId() : null;
        publishInterviewChange(saved, actorId, "Lịch phỏng vấn đã bị hủy");
        publishApplicationSync(app, actorId);
        realtimePublisher.publishToStaff("SLOT_UPDATED", null, "RELEASED", null, actorId,
                interview.getInterviewer() != null ? List.of(interview.getInterviewer().getId()) : null);

        return saved;
    }

    @Transactional
    public Interview rescheduleInterview(Long interviewId, ScheduleInterviewRequest req, User currentUser) {
        Interview interview = getInterviewById(interviewId);
        if ("COMPLETED".equals(interview.getStatus()) || "CANCELLED".equals(interview.getStatus())) {
            throw new AppException("Không thể đổi lịch phỏng vấn đã hoàn thành hoặc đã hủy.", HttpStatus.BAD_REQUEST);
        }

        User interviewer = userRepository.findById(req.getInterviewerId())
                .orElseThrow(() -> new AppException("Interviewer không tồn tại", HttpStatus.NOT_FOUND));

        if (!Boolean.TRUE.equals(interviewer.getIsActive())) {
            throw new AppException("Người phỏng vấn này đang bị khóa tài khoản", HttpStatus.BAD_REQUEST);
        }

        if (req.getScheduledAt() == null || req.getScheduledAt().isBefore(LocalDateTime.now())) {
            throw new AppException("Không thể đổi lịch phỏng vấn sang thời gian trong quá khứ", HttpStatus.BAD_REQUEST);
        }

        int duration = req.getDurationMinutes() != null ? req.getDurationMinutes() : 60;
        if (duration < 15 || duration > 480) {
            throw new AppException("Thời lượng phỏng vấn phải từ 15 đến 480 phút", HttpStatus.BAD_REQUEST);
        }

        validateNoInterviewerOverlap(interviewer.getId(), req.getScheduledAt(), duration, interviewId);
        validateNoCandidateOverlap(interview.getApplication(), req.getScheduledAt(), duration, interviewId);

        // Giải phóng slot cũ nếu có
        leaderSlotRepository.findByInterviewId(interviewId).ifPresent(oldSlot -> {
            if (req.getSlotId() == null || !oldSlot.getId().equals(req.getSlotId())) {
                oldSlot.setIsBooked(false);
                oldSlot.setInterviewId(null);
                leaderSlotRepository.save(oldSlot);
            }
        });

        if (req.getSlotId() != null) {
            LeaderInterviewSlot newSlot = leaderSlotRepository.findById(req.getSlotId())
                    .orElseThrow(() -> new AppException("Khung giờ Leader không tồn tại", HttpStatus.NOT_FOUND));
            if (!newSlot.getLeader().getId().equals(interviewer.getId())) {
                throw new AppException("Khung giờ đã chọn không thuộc về người phỏng vấn này", HttpStatus.BAD_REQUEST);
            }
            if (Boolean.TRUE.equals(newSlot.getIsBooked()) && !interviewId.equals(newSlot.getInterviewId())) {
                throw new AppException("Khung giờ này đã được đặt lịch trước đó", HttpStatus.CONFLICT);
            }
            validateTimeWithinSlot(newSlot, req.getScheduledAt(), duration);
            newSlot.setIsBooked(true);
            newSlot.setInterviewId(interviewId);
            leaderSlotRepository.save(newSlot);
        }

        interview.setInterviewer(interviewer);
        interview.setScheduledAt(req.getScheduledAt());
        interview.setDurationMinutes(duration);
        interview.setInterviewType(req.getInterviewType() != null ? req.getInterviewType() : interview.getInterviewType());
        interview.setLocationOrLink(req.getLocationOrLink());
        String sanitizedNotes = req.getNotes() != null
                ? req.getNotes().replace("[Ứng viên đã xác nhận tham gia]", "").trim()
                : null;
        interview.setNotes(StringUtils.hasText(sanitizedNotes) ? sanitizedNotes : null);
        interview.setStatus("RESCHEDULED");

        Interview saved = interviewRepository.save(interview);
        Application app = interview.getApplication();

        historyRepository.save(ApplicationHistory.builder()
                .application(app)
                .fromStatus(app.getCurrentStatus())
                .toStatus(app.getCurrentStatus())
                .note("Đổi lịch phỏng vấn sang " + saved.getScheduledAt().format(VI_DT_FMT) + " với " + interviewer.getFullName())
                .changedBy(currentUser)
                .build());

        if (app.getCandidate() != null && app.getCandidate().getUser() != null) {
            notificationService.createNotification(
                    app.getCandidate().getUser(),
                    "Cập nhật thời gian phỏng vấn",
                    "Lịch phỏng vấn vị trí \"" + app.getJob().getTitle() + "\" đã được chuyển sang "
                            + saved.getScheduledAt().format(VI_DT_FMT) + ".",
                    "INTERVIEW",
                    "/candidate/interviews"
            );
        }
        notificationService.createNotification(
                interviewer,
                "Cập nhật lịch phỏng vấn",
                "Lịch phỏng vấn ứng viên " + app.getCandidate().getFullName() + " đã được cập nhật sang "
                        + saved.getScheduledAt().format(VI_DT_FMT) + ".",
                "INTERVIEW",
                "/admin/interviews/" + saved.getId()
        );

        Long actorId = currentUser != null ? currentUser.getId() : null;
        publishInterviewChange(saved, actorId, "Đã cập nhật thời gian phỏng vấn");
        realtimePublisher.publishToStaff("SLOT_UPDATED", req.getSlotId(), "UPDATED", null, actorId, List.of(interviewer.getId()));

        return saved;
    }

    @Transactional
    public Interview confirmByCandidate(Long interviewId, Long candidateUserId) {
        Interview interview = getInterviewById(interviewId);
        Application app = interview.getApplication();
        if (app == null || app.getCandidate() == null || app.getCandidate().getUser() == null
                || !app.getCandidate().getUser().getId().equals(candidateUserId)) {
            throw new AppException("Bạn không có quyền xác nhận lịch phỏng vấn này", HttpStatus.FORBIDDEN);
        }
        if ("CANCELLED".equals(interview.getStatus()) || "COMPLETED".equals(interview.getStatus())) {
            throw new AppException("Lịch phỏng vấn này không thể xác nhận nữa.", HttpStatus.BAD_REQUEST);
        }

        String marker = "[Ứng viên đã xác nhận tham gia]";
        if (interview.getNotes() == null || !interview.getNotes().contains(marker)) {
            interview.setNotes((StringUtils.hasText(interview.getNotes()) ? interview.getNotes() + "\n" : "") + marker);
        }
        Interview saved = interviewRepository.save(interview);

        if (interview.getInterviewer() != null) {
            notificationService.createNotification(
                    interview.getInterviewer(),
                    "Ứng viên đã xác nhận lịch phỏng vấn",
                    app.getCandidate().getFullName() + " đã xác nhận tham gia buổi phỏng vấn lúc "
                            + interview.getScheduledAt().format(VI_DT_FMT) + ".",
                    "INTERVIEW",
                    "/admin/interviews/" + saved.getId()
            );
        }
        notifyHrTeam(
                "Ứng viên xác nhận tham gia PV",
                app.getCandidate().getFullName() + " xác nhận tham gia phỏng vấn vị trí \"" + app.getJob().getTitle() + "\".",
                "/admin/interviews/" + saved.getId()
        );

        publishInterviewChange(saved, candidateUserId, "Ứng viên đã xác nhận tham gia phỏng vấn");

        return saved;
    }

    @Transactional
    public Interview requestRescheduleByCandidate(Long interviewId, Long candidateUserId, String reason) {
        Interview interview = getInterviewById(interviewId);
        Application app = interview.getApplication();
        if (app == null || app.getCandidate() == null || app.getCandidate().getUser() == null
                || !app.getCandidate().getUser().getId().equals(candidateUserId)) {
            throw new AppException("Bạn không có quyền thao tác trên lịch phỏng vấn này", HttpStatus.FORBIDDEN);
        }
        if ("CANCELLED".equals(interview.getStatus()) || "COMPLETED".equals(interview.getStatus())) {
            throw new AppException("Không thể xin đổi lịch cho buổi phỏng vấn đã kết thúc.", HttpStatus.BAD_REQUEST);
        }

        String noteLine = "[Ứng viên đề xuất đổi lịch]: " + (StringUtils.hasText(reason) ? reason.trim() : "Bận đột xuất");
        interview.setNotes((StringUtils.hasText(interview.getNotes()) ? interview.getNotes() + "\n" : "") + noteLine);
        Interview saved = interviewRepository.save(interview);

        notifyHrTeam(
                "Ứng viên xin đổi lịch phỏng vấn",
                app.getCandidate().getFullName() + " (" + app.getJob().getTitle() + ") đề xuất đổi lịch: "
                        + (StringUtils.hasText(reason) ? reason.trim() : "Không có ghi chú"),
                "/admin/interviews/" + saved.getId()
        );
        if (interview.getInterviewer() != null) {
            notificationService.createNotification(
                    interview.getInterviewer(),
                    "Ứng viên xin đổi lịch phỏng vấn",
                    app.getCandidate().getFullName() + " vừa gửi yêu cầu đổi lịch buổi phỏng vấn lúc "
                            + interview.getScheduledAt().format(VI_DT_FMT) + ".",
                    "INTERVIEW",
                    "/admin/interviews/" + saved.getId()
            );
        }

        publishInterviewChange(saved, candidateUserId, "Ứng viên vừa gửi yêu cầu đổi lịch phỏng vấn");

        return saved;
    }

    public List<Interview> getAdminInterviews(Long interviewerId, String search, CustomUserDetails userDetails) {
        boolean canReadAll = userDetails != null && userDetails.hasPermission("interview:read:all");
        Long effectiveInterviewerId = canReadAll ? interviewerId : (userDetails != null ? userDetails.getId() : null);
        List<Interview> list = effectiveInterviewerId != null
                ? interviewRepository.findByInterviewerIdOrderByScheduledAtDesc(effectiveInterviewerId)
                : interviewRepository.findAllByOrderByScheduledAtDesc();
        if (!StringUtils.hasText(search)) {
            return list;
        }
        String kw = search.trim().toLowerCase();
        return list.stream().filter(i -> {
            String candName = i.getApplication() != null && i.getApplication().getCandidate() != null
                    ? i.getApplication().getCandidate().getFullName() : "";
            String candEmail = i.getApplication() != null && i.getApplication().getCandidate() != null
                    ? i.getApplication().getCandidate().getEmail() : "";
            String jobTitle = i.getApplication() != null && i.getApplication().getJob() != null
                    ? i.getApplication().getJob().getTitle() : "";
            String interviewerName = i.getInterviewer() != null ? i.getInterviewer().getFullName() : "";
            return candName.toLowerCase().contains(kw)
                    || candEmail.toLowerCase().contains(kw)
                    || jobTitle.toLowerCase().contains(kw)
                    || interviewerName.toLowerCase().contains(kw);
        }).toList();
    }

    public List<Interview> getInterviewsByApplication(Long applicationId) {
        return interviewRepository.findByApplicationIdOrderByScheduledAtDesc(applicationId);
    }

    public Interview getInterviewByIdScoped(Long id, CustomUserDetails userDetails) {
        Interview interview = getInterviewById(id);
        boolean canReadAll = userDetails != null && userDetails.hasPermission("interview:read:all");
        if (!canReadAll && userDetails != null) {
            if (interview.getInterviewer() == null || !interview.getInterviewer().getId().equals(userDetails.getId())) {
                throw new AppException("Bạn không có quyền xem buổi phỏng vấn của người khác", HttpStatus.FORBIDDEN);
            }
        }
        return interview;
    }

    public Interview getInterviewById(Long id) {
        return interviewRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy lịch phỏng vấn với ID: " + id, HttpStatus.NOT_FOUND));
    }

    public List<Interview> getCandidateInterviews(Long candidateUserId) {
        return interviewRepository.findByCandidateUserId(candidateUserId);
    }

    @Transactional
    public InterviewEvaluation evaluateInterview(Long interviewId, EvaluationRequest req, User evaluator, boolean canEvaluateAny) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new AppException("Lịch phỏng vấn không tồn tại", HttpStatus.NOT_FOUND));

        if (!canEvaluateAny && evaluator != null) {
            if (interview.getInterviewer() == null || !interview.getInterviewer().getId().equals(evaluator.getId())) {
                throw new AppException("Bạn chỉ có thể chấm điểm buổi phỏng vấn được phân công cho mình", HttpStatus.FORBIDDEN);
            }
        }

        if ("CANCELLED".equals(interview.getStatus())) {
            throw new AppException("Không thể chấm điểm cho buổi phỏng vấn đã bị hủy", HttpStatus.BAD_REQUEST);
        }

        InterviewEvaluation eval = evaluationRepository.findByInterviewId(interviewId)
                .orElse(InterviewEvaluation.builder().interview(interview).build());

        eval.setTechnicalScore(req.getTechnicalScore());
        eval.setCommunicationScore(req.getCommunicationScore());
        eval.setProblemSolvingScore(req.getProblemSolvingScore());
        eval.setTeamworkScore(req.getTeamworkScore());
        eval.setGeneralNotes(req.getGeneralNotes());
        String result = req.getResult() != null ? req.getResult().toUpperCase() : "PENDING";
        eval.setResult(result);
        eval.setSubmittedBy(evaluator);

        InterviewEvaluation saved = evaluationRepository.save(eval);

        if ("PASS".equals(result) || "FAIL".equals(result)) {
            interview.setStatus("COMPLETED");
            interviewRepository.save(interview);

            Application app = interview.getApplication();
            if (app != null && app.getCurrentStatus() != ApplicationStatus.HIRED
                    && app.getCurrentStatus() != ApplicationStatus.WITHDRAWN
                    && app.getCurrentStatus() != ApplicationStatus.REJECTED
                    && app.getCurrentStatus() != ApplicationStatus.OFFER) {
                ApplicationStatus fromStatus = app.getCurrentStatus();
                ApplicationStatus toStatus = "PASS".equals(result)
                        ? ApplicationStatus.INTERVIEW_PASSED
                        : ApplicationStatus.REJECTED;

                if (fromStatus != toStatus) {
                    app.setCurrentStatus(toStatus);
                    if (toStatus == ApplicationStatus.REJECTED) {
                        app.setRejectionReason(StringUtils.hasText(req.getGeneralNotes())
                                ? req.getGeneralNotes()
                                : "Chưa đạt yêu cầu sau buổi phỏng vấn chuyên môn.");
                    }
                    applicationRepository.save(app);

                    historyRepository.save(ApplicationHistory.builder()
                            .application(app)
                            .fromStatus(fromStatus)
                            .toStatus(toStatus)
                            .note("Kết quả đánh giá phỏng vấn: " + ("PASS".equals(result) ? "ĐẠT" : "CHƯA ĐẠT"))
                            .rejectionReason(toStatus == ApplicationStatus.REJECTED ? app.getRejectionReason() : null)
                            .changedBy(evaluator)
                            .build());

                    if (app.getCandidate() != null && app.getCandidate().getUser() != null) {
                        boolean passed = "PASS".equals(result);
                        notificationService.createNotification(
                                app.getCandidate().getUser(),
                                passed ? "Chúc mừng! Bạn đã đạt vòng phỏng vấn" : "Thông báo kết quả phỏng vấn",
                                passed
                                        ? "Bạn đã vượt qua vòng phỏng vấn cho vị trí \"" + app.getJob().getTitle() + "\". Bộ phận HR sẽ sớm liên hệ bước tiếp theo."
                                        : "Cảm ơn bạn đã tham gia phỏng vấn vị trí \"" + app.getJob().getTitle() + "\". Rất tiếc kết quả chưa phù hợp ở đợt này.",
                                "INTERVIEW",
                                "/candidate/applications"
                        );
                        notificationService.sendHtmlEmailAsync(
                                app.getCandidate().getEmail(),
                                passed
                                        ? "[RecruitPro] Chúc mừng bạn đã đạt phỏng vấn - " + app.getJob().getTitle()
                                        : "[RecruitPro] Thông báo kết quả phỏng vấn - " + app.getJob().getTitle(),
                                buildInterviewResultEmailHtml(
                                        app.getCandidate().getFullName(),
                                        app.getJob().getTitle(),
                                        passed
                                )
                        );
                    }

                    notifyHrTeam(
                            "Có kết quả phỏng vấn mới",
                            "Hội đồng đã chấm " + ("PASS".equals(result) ? "ĐẠT" : "CHƯA ĐẠT")
                                    + " cho ứng viên " + app.getCandidate().getFullName() + " (" + app.getJob().getTitle() + ").",
                            "/admin/candidates/" + app.getId()
                    );
                }
            }
        }

        Long actorId = evaluator != null ? evaluator.getId() : null;
        publishInterviewChange(interview, actorId, "Đã cập nhật kết quả đánh giá phỏng vấn");
        if (interview.getApplication() != null) {
            publishApplicationSync(interview.getApplication(), actorId);
        }

        return saved;
    }

    private void validateNoInterviewerOverlap(Long interviewerId, LocalDateTime newStart, int durationMinutes, Long excludeInterviewId) {
        LocalDateTime newEnd = newStart.plusMinutes(durationMinutes);
        List<Interview> existing = interviewRepository.findByInterviewerIdOrderByScheduledAtDesc(interviewerId);
        for (Interview inv : existing) {
            if (excludeInterviewId != null && excludeInterviewId.equals(inv.getId())) continue;
            if (!"SCHEDULED".equals(inv.getStatus()) && !"RESCHEDULED".equals(inv.getStatus())) continue;
            LocalDateTime existStart = inv.getScheduledAt();
            LocalDateTime existEnd = existStart.plusMinutes(inv.getDurationMinutes() != null ? inv.getDurationMinutes() : 60);
            if (newStart.isBefore(existEnd) && newEnd.isAfter(existStart)) {
                throw new AppException("Người phỏng vấn đã có lịch trùng vào khung giờ " + existStart.format(VI_DT_FMT) + ".", HttpStatus.CONFLICT);
            }
        }
    }

    private void validateNoCandidateOverlap(Application app, LocalDateTime newStart, int durationMinutes, Long excludeInterviewId) {
        if (app == null || app.getCandidate() == null || app.getCandidate().getUser() == null) return;
        LocalDateTime newEnd = newStart.plusMinutes(durationMinutes);
        List<Interview> candidateInterviews = interviewRepository.findByCandidateUserId(app.getCandidate().getUser().getId());
        for (Interview inv : candidateInterviews) {
            if (excludeInterviewId != null && excludeInterviewId.equals(inv.getId())) continue;
            if (!"SCHEDULED".equals(inv.getStatus()) && !"RESCHEDULED".equals(inv.getStatus())) continue;
            LocalDateTime existStart = inv.getScheduledAt();
            LocalDateTime existEnd = existStart.plusMinutes(inv.getDurationMinutes() != null ? inv.getDurationMinutes() : 60);
            if (newStart.isBefore(existEnd) && newEnd.isAfter(existStart)) {
                throw new AppException("Ứng viên đã có lịch phỏng vấn khác trùng vào khung giờ " + existStart.format(VI_DT_FMT) + ".", HttpStatus.CONFLICT);
            }
        }
    }

    private void validateTimeWithinSlot(LeaderInterviewSlot slot, LocalDateTime scheduledAt, int durationMinutes) {
        if (!scheduledAt.toLocalDate().equals(slot.getSlotDate())) {
            throw new AppException("Ngày phỏng vấn phải trùng với ngày của khung giờ Leader đã chọn (" + slot.getSlotDate() + ")", HttpStatus.BAD_REQUEST);
        }
        java.time.LocalTime startTime = scheduledAt.toLocalTime();
        LocalDateTime endDateTime = scheduledAt.plusMinutes(durationMinutes);
        if (!endDateTime.toLocalDate().equals(slot.getSlotDate())
                || startTime.isBefore(slot.getStartTime())
                || endDateTime.toLocalTime().isAfter(slot.getEndTime())) {
            throw new AppException("Khung giờ phỏng vấn phải nằm trong khoảng " + slot.getStartTime() + " - " + slot.getEndTime() + " của slot đã chọn", HttpStatus.BAD_REQUEST);
        }
    }

    private void publishInterviewChange(Interview inv, Long actorUserId, String message) {
        if (inv == null) return;
        List<Long> extraUsers = new ArrayList<>();
        if (inv.getInterviewer() != null && inv.getInterviewer().getId() != null) {
            extraUsers.add(inv.getInterviewer().getId());
        }
        Application app = inv.getApplication();
        if (app != null && app.getCandidate() != null && app.getCandidate().getUser() != null && app.getCandidate().getUser().getId() != null) {
            extraUsers.add(app.getCandidate().getUser().getId());
        }
        realtimePublisher.publishToStaff("INTERVIEW_UPDATED", inv.getId(), inv.getStatus(), message, actorUserId, extraUsers);
    }

    private void publishApplicationSync(Application app, Long actorUserId) {
        if (app == null) return;
        List<Long> extraUsers = new ArrayList<>();
        if (app.getCandidate() != null && app.getCandidate().getUser() != null && app.getCandidate().getUser().getId() != null) {
            extraUsers.add(app.getCandidate().getUser().getId());
        }
        if (app.getAssignedLeader() != null && app.getAssignedLeader().getId() != null) {
            extraUsers.add(app.getAssignedLeader().getId());
        }
        realtimePublisher.publishToStaff(
                "APPLICATION_UPDATED",
                app.getId(),
                app.getCurrentStatus() != null ? app.getCurrentStatus().name() : null,
                null,
                actorUserId,
                extraUsers
        );
    }

    private void notifyHrTeam(String title, String content, String linkUrl) {
        List<User> hrUsers = userRepository.findActiveUsersByPermissionCodes(List.of("interview:create", "application:assign_leader"));
        for (User u : hrUsers) {
            notificationService.createNotification(u, title, content, "INTERVIEW", linkUrl);
        }
    }

    private String buildInterviewResultEmailHtml(String candidateName, String jobTitle, boolean passed) {
        String safeName = HtmlUtils.htmlEscape(candidateName != null ? candidateName : "Ứng viên");
        String safeJobTitle = HtmlUtils.htmlEscape(jobTitle != null ? jobTitle : "Vị trí tuyển dụng");
        String trackingUrl = (frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173")
                + "/candidate/applications";

        if (passed) {
            return """
                    <div style="font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; padding: 32px 16px; color: #0f172a;">
                      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden;">
                        <div style="height: 5px; background: linear-gradient(90deg, #10b981, #4f46e5);"></div>
                        <div style="padding: 28px 32px;">
                          <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: #059669; text-transform: uppercase;">
                            KẾT QUẢ PHỎNG VẤN · ĐẠT YÊU CẦU
                          </p>
                          <h1 style="margin: 0 0 16px; font-size: 22px; color: #0f172a;">
                            Chúc mừng bạn đã vượt qua vòng phỏng vấn!
                          </h1>
                          <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #334155;">
                            Xin chào <strong>%s</strong>,
                          </p>
                          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                            Cảm ơn bạn đã dành thời gian tham gia buổi phỏng vấn cho vị trí <strong>%s</strong>. Hội đồng chuyên môn đánh giá rất cao năng lực và sự phù hợp của bạn.
                          </p>
                          <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px 18px; margin-bottom: 22px; font-size: 13.5px; color: #065f46;">
                            <strong>Bước tiếp theo:</strong> Bộ phận Nhân sự (HR) sẽ sớm liên hệ với bạn để trao đổi chi tiết về thư mời nhận việc (Offer) và thời gian gia nhập.
                          </div>
                          <div style="text-align: center; margin-bottom: 22px;">
                            <a href="%s" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
                              Theo dõi hồ sơ trên Cổng Ứng Viên →
                            </a>
                          </div>
                          <p style="margin: 0; font-size: 12px; color: #94a3b8; text-align: center;">
                            Trân trọng,<br/>Đội ngũ Tuyển dụng RecruitPro
                          </p>
                        </div>
                      </div>
                    </div>
                    """.formatted(safeName, safeJobTitle, trackingUrl);
        }

        return """
                <div style="font-family: Arial, Helvetica, sans-serif; background-color: #f8fafc; padding: 32px 16px; color: #0f172a;">
                  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="height: 5px; background: linear-gradient(90deg, #64748b, #4f46e5);"></div>
                    <div style="padding: 28px 32px;">
                      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: #475569; text-transform: uppercase;">
                        THÔNG BÁO KẾT QUẢ PHỎNG VẤN
                      </p>
                      <h1 style="margin: 0 0 16px; font-size: 20px; color: #0f172a;">
                        Cảm ơn bạn đã tham gia phỏng vấn
                      </h1>
                      <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Xin chào <strong>%s</strong>,
                      </p>
                      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Chân thành cảm ơn bạn đã quan tâm và tham gia buổi phỏng vấn cho vị trí <strong>%s</strong> tại công ty chúng tôi.
                      </p>
                      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Sau khi cân nhắc kỹ lưỡng, chúng tôi rất tiếc phải thông báo hồ sơ của bạn chưa thật sự phù hợp với định hướng hiện tại của vị trí này. Chúng tôi xin phép lưu giữ thông tin của bạn để ưu tiên liên hệ khi có cơ hội phù hợp hơn trong tương lai.
                      </p>
                      <div style="text-align: center; margin-bottom: 22px;">
                        <a href="%s" style="display: inline-block; background: #475569; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 10px 20px; border-radius: 10px;">
                          Xem trạng thái hồ sơ
                        </a>
                      </div>
                      <p style="margin: 0; font-size: 12px; color: #94a3b8; text-align: center;">
                        Chúc bạn nhiều sức khỏe và thành công trên con đường sự nghiệp.<br/>Đội ngũ Tuyển dụng RecruitPro
                      </p>
                    </div>
                  </div>
                </div>
                """.formatted(safeName, safeJobTitle, trackingUrl);
    }
}
