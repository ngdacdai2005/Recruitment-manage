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
import com.recruitment.repository.ApplicationHistoryRepository;
import com.recruitment.repository.ApplicationRepository;
import com.recruitment.repository.InterviewEvaluationRepository;
import com.recruitment.repository.InterviewRepository;
import com.recruitment.repository.LeaderInterviewSlotRepository;
import com.recruitment.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InterviewService {

    private final InterviewRepository interviewRepository;
    private final InterviewEvaluationRepository evaluationRepository;
    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final LeaderInterviewSlotRepository leaderSlotRepository;
    private final UserRepository userRepository;

    @Transactional
    public Interview scheduleInterview(ScheduleInterviewRequest req, User currentUser) {
        Application app = applicationRepository.findById(req.getApplicationId())
                .orElseThrow(() -> new AppException("Đơn ứng tuyển không tồn tại", HttpStatus.NOT_FOUND));

        User interviewer = userRepository.findById(req.getInterviewerId())
                .orElseThrow(() -> new AppException("Interviewer không tồn tại", HttpStatus.NOT_FOUND));

        LeaderInterviewSlot bookedSlot = null;
        if (req.getSlotId() != null) {
            bookedSlot = leaderSlotRepository.findById(req.getSlotId())
                    .orElseThrow(() -> new AppException("Khung giờ Leader không tồn tại", HttpStatus.NOT_FOUND));
            if (Boolean.TRUE.equals(bookedSlot.getIsBooked())) {
                throw new AppException("Khung giờ này đã được đặt lịch trước đó", HttpStatus.CONFLICT);
            }
        }

        Interview interview = Interview.builder()
                .application(app)
                .interviewer(interviewer)
                .scheduledAt(req.getScheduledAt())
                .durationMinutes(req.getDurationMinutes() != null ? req.getDurationMinutes() : 60)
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

        ApplicationStatus prevStatus = app.getCurrentStatus();
        if (prevStatus == ApplicationStatus.APPLIED
                || prevStatus == ApplicationStatus.SENT_TO_LEADER
                || prevStatus == ApplicationStatus.SCREENING
                || prevStatus == ApplicationStatus.PENDING_SCHEDULE) {
            app.setCurrentStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
            applicationRepository.save(app);

            historyRepository.save(ApplicationHistory.builder()
                    .application(app)
                    .fromStatus(prevStatus)
                    .toStatus(ApplicationStatus.INTERVIEW_SCHEDULED)
                    .note("Đã lên lịch phỏng vấn (" + saved.getInterviewType() + ") với " + interviewer.getFullName())
                    .changedBy(currentUser)
                    .build());
        }

        return saved;
    }

    public List<Interview> getAdminInterviews(Long interviewerId, String search) {
        List<Interview> list = interviewerId != null
                ? interviewRepository.findByInterviewerIdOrderByScheduledAtDesc(interviewerId)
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

    public Interview getInterviewById(Long id) {
        return interviewRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy lịch phỏng vấn với ID: " + id, HttpStatus.NOT_FOUND));
    }

    public List<Interview> getCandidateInterviews(Long candidateUserId) {
        return interviewRepository.findByCandidateUserId(candidateUserId);
    }

    @Transactional
    public InterviewEvaluation evaluateInterview(Long interviewId, EvaluationRequest req, User evaluator) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new AppException("Lịch phỏng vấn không tồn tại", HttpStatus.NOT_FOUND));

        InterviewEvaluation eval = evaluationRepository.findByInterviewId(interviewId)
                .orElse(InterviewEvaluation.builder().interview(interview).build());

        eval.setTechnicalScore(req.getTechnicalScore());
        eval.setCommunicationScore(req.getCommunicationScore());
        eval.setProblemSolvingScore(req.getProblemSolvingScore());
        eval.setTeamworkScore(req.getTeamworkScore());
        eval.setGeneralNotes(req.getGeneralNotes());
        eval.setResult(req.getResult() != null ? req.getResult() : "PENDING");
        eval.setSubmittedBy(evaluator);

        InterviewEvaluation saved = evaluationRepository.save(eval);

        if ("PASS".equalsIgnoreCase(req.getResult()) || "FAIL".equalsIgnoreCase(req.getResult())) {
            interview.setStatus("COMPLETED");
            interviewRepository.save(interview);
        }

        return saved;
    }
}

