package com.recruitment.service;

import com.recruitment.dto.request.AvailabilityExceptionRequest;
import com.recruitment.dto.request.LeaderSlotRequest;
import com.recruitment.dto.request.WeeklyScheduleBulkRequest;
import com.recruitment.dto.response.AvailableSlotResponse;
import com.recruitment.dto.response.LeaderWeekAvailabilityResponse;
import com.recruitment.dto.response.WeeklyScheduleDayResponse;
import com.recruitment.entity.Interview;
import com.recruitment.entity.LeaderAvailabilityException;
import com.recruitment.entity.LeaderInterviewSlot;
import com.recruitment.entity.LeaderWeeklySchedule;
import com.recruitment.entity.User;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.InterviewRepository;
import com.recruitment.repository.LeaderAvailabilityExceptionRepository;
import com.recruitment.repository.LeaderInterviewSlotRepository;
import com.recruitment.repository.LeaderWeeklyScheduleRepository;
import com.recruitment.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class LeaderSlotService {

    private static final int MIN_AVAILABLE_MINUTES = 15;

    private final LeaderWeeklyScheduleRepository weeklyScheduleRepository;
    private final LeaderAvailabilityExceptionRepository exceptionRepository;
    private final LeaderInterviewSlotRepository legacySlotRepository;
    private final InterviewRepository interviewRepository;
    private final UserRepository userRepository;
    private final RealtimePublisher realtimePublisher;

    private record TimeWindow(LocalTime start, LocalTime end, String source, Long exceptionId) {
    }

    @Transactional(readOnly = true)
    public LeaderWeekAvailabilityResponse getWeekAvailability(Long leaderId, LocalDate weekStartParam) {
        LocalDate today = LocalDate.now();
        LocalDate weekStart = weekStartParam != null
                ? weekStartParam.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                : today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = weekStart.plusDays(6);

        List<LeaderWeeklySchedule> allWeekly = weeklyScheduleRepository.findByLeaderIdOrderByDayOfWeekAscStartTimeAsc(leaderId);
        List<LeaderAvailabilityException> exceptions = exceptionRepository
                .findByLeaderIdAndExceptionDateBetweenOrderByExceptionDateAscStartTimeAsc(leaderId, weekStart, weekEnd);
        List<Interview> interviews = interviewRepository.findActiveScheduledByInterviewerBetween(
                leaderId,
                weekStart.atStartOfDay(),
                weekEnd.plusDays(1).atStartOfDay()
        );

        Map<Integer, List<LeaderWeeklySchedule>> weeklyByDay = allWeekly.stream()
                .filter(s -> Boolean.TRUE.equals(s.getIsActive()))
                .collect(Collectors.groupingBy(LeaderWeeklySchedule::getDayOfWeek));

        Map<LocalDate, List<LeaderAvailabilityException>> exceptionsByDate = exceptions.stream()
                .collect(Collectors.groupingBy(LeaderAvailabilityException::getExceptionDate));

        Map<LocalDate, List<Interview>> interviewsByDate = interviews.stream()
                .collect(Collectors.groupingBy(i -> i.getScheduledAt().toLocalDate()));

        List<LeaderWeekAvailabilityResponse.DayColumn> dayColumns = new ArrayList<>(7);
        long openMinutes = 0;
        long bookedMinutes = 0;
        long openSlotCount = 0;
        long bookedInterviewCount = 0;

        for (int i = 0; i < 7; i++) {
            LocalDate date = weekStart.plusDays(i);
            int dow = date.getDayOfWeek().getValue();

            List<LeaderWeeklySchedule> dayRules = weeklyByDay.getOrDefault(dow, List.of());
            List<LeaderAvailabilityException> dayExceptions = exceptionsByDate.getOrDefault(date, List.of());
            List<Interview> dayInterviews = interviewsByDate.getOrDefault(date, List.of());

            List<TimeWindow> openWindows = computeDayOpenWindows(dayRules, dayExceptions, dayInterviews);

            List<LeaderWeekAvailabilityResponse.OpenSlotItem> openItems = openWindows.stream()
                    .map(w -> LeaderWeekAvailabilityResponse.OpenSlotItem.builder()
                            .startTime(w.start())
                            .endTime(w.end())
                            .source(w.source())
                            .exceptionId(w.exceptionId())
                            .build())
                    .toList();

            openSlotCount += openItems.size();
            for (TimeWindow w : openWindows) {
                openMinutes += Duration.between(w.start(), w.end()).toMinutes();
            }

            List<LeaderWeekAvailabilityResponse.BookedInterviewItem> bookedItems = dayInterviews.stream()
                    .map(inv -> {
                        int dur = inv.getDurationMinutes() != null ? inv.getDurationMinutes() : 60;
                        LocalTime st = inv.getScheduledAt().toLocalTime();
                        LocalTime et = st.plusMinutes(dur);
                        String candName = inv.getApplication() != null && inv.getApplication().getCandidate() != null
                                ? inv.getApplication().getCandidate().getFullName() : "Ứng viên";
                        String jobTitle = inv.getApplication() != null && inv.getApplication().getJob() != null
                                ? inv.getApplication().getJob().getTitle() : "";
                        return LeaderWeekAvailabilityResponse.BookedInterviewItem.builder()
                                .interviewId(inv.getId())
                                .applicationId(inv.getApplication() != null ? inv.getApplication().getId() : null)
                                .candidateName(candName)
                                .jobTitle(jobTitle)
                                .scheduledAt(inv.getScheduledAt())
                                .startTime(st)
                                .endTime(et)
                                .interviewType(inv.getInterviewType())
                                .status(inv.getStatus())
                                .build();
                    })
                    .toList();

            bookedInterviewCount += bookedItems.size();
            for (Interview inv : dayInterviews) {
                bookedMinutes += inv.getDurationMinutes() != null ? inv.getDurationMinutes() : 60;
            }

            List<LeaderWeekAvailabilityResponse.ExceptionItem> exceptionItems = dayExceptions.stream()
                    .map(ex -> LeaderWeekAvailabilityResponse.ExceptionItem.builder()
                            .id(ex.getId())
                            .exceptionDate(ex.getExceptionDate())
                            .exceptionType(ex.getExceptionType())
                            .startTime(ex.getStartTime())
                            .endTime(ex.getEndTime())
                            .isFullDay(ex.getIsFullDay())
                            .reason(ex.getReason())
                            .build())
                    .toList();

            dayColumns.add(LeaderWeekAvailabilityResponse.DayColumn.builder()
                    .date(date)
                    .dayOfWeek(dow)
                    .isToday(date.isEqual(today))
                    .availableSlots(openItems)
                    .bookedInterviews(bookedItems)
                    .exceptions(exceptionItems)
                    .build());
        }

        long totalCapacityMinutes = openMinutes + bookedMinutes;
        double totalHours = Math.round((totalCapacityMinutes / 60.0) * 10.0) / 10.0;
        int utilization = totalCapacityMinutes > 0
                ? (int) Math.min(100, Math.round((double) bookedMinutes / totalCapacityMinutes * 100.0))
                : 0;

        return LeaderWeekAvailabilityResponse.builder()
                .weekStart(weekStart)
                .weekEnd(weekEnd)
                .totalHours(totalHours)
                .availableSlotCount(openSlotCount)
                .bookedInterviewCount(bookedInterviewCount)
                .utilizationPercent(utilization)
                .hasWeeklyScheduleConfigured(!allWeekly.isEmpty())
                .days(dayColumns)
                .weeklySchedules(toWeeklyScheduleResponse(allWeekly))
                .build();
    }

    @Transactional(readOnly = true)
    public List<WeeklyScheduleDayResponse> getWeeklySchedule(Long leaderId) {
        List<LeaderWeeklySchedule> all = weeklyScheduleRepository.findByLeaderIdOrderByDayOfWeekAscStartTimeAsc(leaderId);
        return toWeeklyScheduleResponse(all);
    }

    @Transactional
    public List<WeeklyScheduleDayResponse> saveWeeklySchedule(Long leaderId, WeeklyScheduleBulkRequest request) {
        User leader = userRepository.findById(leaderId)
                .orElseThrow(() -> new AppException("Không tìm thấy thông tin Leader", HttpStatus.NOT_FOUND));

        List<LeaderWeeklySchedule> toSave = new ArrayList<>();
        for (WeeklyScheduleBulkRequest.DayScheduleInput day : request.getDays()) {
            if (!day.isEnabled() || day.getBlocks() == null || day.getBlocks().isEmpty()) {
                continue;
            }
            List<WeeklyScheduleBulkRequest.TimeBlockInput> sorted = day.getBlocks().stream()
                    .sorted(Comparator.comparing(WeeklyScheduleBulkRequest.TimeBlockInput::getStartTime))
                    .toList();

            LocalTime prevEnd = null;
            for (WeeklyScheduleBulkRequest.TimeBlockInput block : sorted) {
                if (!block.getStartTime().isBefore(block.getEndTime())) {
                    throw new AppException("Giờ kết thúc phải lớn hơn giờ bắt đầu (Thứ " + (day.getDayOfWeek() + 1) + ")", HttpStatus.BAD_REQUEST);
                }
                if (Duration.between(block.getStartTime(), block.getEndTime()).toMinutes() < MIN_AVAILABLE_MINUTES) {
                    throw new AppException("Mỗi khung giờ mặc định phải có thời lượng tối thiểu 15 phút", HttpStatus.BAD_REQUEST);
                }
                if (prevEnd != null && block.getStartTime().isBefore(prevEnd)) {
                    throw new AppException("Các khung giờ trong cùng một ngày không được chồng chéo nhau", HttpStatus.BAD_REQUEST);
                }
                prevEnd = block.getEndTime();

                toSave.add(LeaderWeeklySchedule.builder()
                        .leader(leader)
                        .dayOfWeek(day.getDayOfWeek())
                        .startTime(block.getStartTime())
                        .endTime(block.getEndTime())
                        .isActive(true)
                        .build());
            }
        }

        weeklyScheduleRepository.deleteByLeaderId(leaderId);
        weeklyScheduleRepository.flush();
        List<LeaderWeeklySchedule> saved = weeklyScheduleRepository.saveAll(toSave);

        realtimePublisher.publishToStaff("SLOT_UPDATED", null, "WEEKLY_UPDATED", "Đã cập nhật lịch làm việc mặc định hàng tuần", leaderId, List.of(leaderId));
        return toWeeklyScheduleResponse(saved);
    }

    @Transactional
    public LeaderAvailabilityException createException(Long leaderId, AvailabilityExceptionRequest req) {
        LocalDate today = LocalDate.now();
        if (req.getExceptionDate().isBefore(today)) {
            throw new AppException("Không thể tạo khung giờ hoặc báo bận cho ngày trong quá khứ", HttpStatus.BAD_REQUEST);
        }

        String type = "BUSY".equalsIgnoreCase(req.getExceptionType()) ? "BUSY" : "AVAILABLE";
        boolean fullDay = "BUSY".equals(type) && Boolean.TRUE.equals(req.getIsFullDay());

        if (!fullDay) {
            if (req.getStartTime() == null || req.getEndTime() == null) {
                throw new AppException("Vui lòng chọn đầy đủ giờ bắt đầu và giờ kết thúc", HttpStatus.BAD_REQUEST);
            }
            if (!req.getStartTime().isBefore(req.getEndTime())) {
                throw new AppException("Giờ kết thúc phải lớn hơn giờ bắt đầu", HttpStatus.BAD_REQUEST);
            }
            if (req.getExceptionDate().isEqual(today) && !req.getEndTime().isAfter(LocalTime.now())) {
                throw new AppException("Khung giờ hôm nay đã trôi qua, vui lòng chọn khung giờ muộn hơn", HttpStatus.BAD_REQUEST);
            }
        }

        User leader = userRepository.findById(leaderId)
                .orElseThrow(() -> new AppException("Không tìm thấy thông tin Leader", HttpStatus.NOT_FOUND));

        LeaderAvailabilityException entity = LeaderAvailabilityException.builder()
                .leader(leader)
                .exceptionDate(req.getExceptionDate())
                .exceptionType(type)
                .isFullDay(fullDay)
                .startTime(fullDay ? null : req.getStartTime())
                .endTime(fullDay ? null : req.getEndTime())
                .reason(StringUtils.hasText(req.getReason()) ? req.getReason().trim() : null)
                .build();

        LeaderAvailabilityException saved = exceptionRepository.save(entity);
        realtimePublisher.publishToStaff(
                "SLOT_UPDATED",
                saved.getId(),
                "EXCEPTION_" + type,
                "AVAILABLE".equals(type) ? "Đã bổ sung khung giờ rảnh mới" : "Đã cập nhật lịch bận / ngoại lệ",
                leaderId,
                List.of(leaderId)
        );
        return saved;
    }

    @Transactional
    public LeaderAvailabilityException createLegacySlotAsException(Long leaderId, LeaderSlotRequest req) {
        return createException(leaderId, AvailabilityExceptionRequest.builder()
                .exceptionDate(req.getSlotDate())
                .exceptionType("AVAILABLE")
                .isFullDay(false)
                .startTime(req.getStartTime())
                .endTime(req.getEndTime())
                .reason(req.getNote())
                .build());
    }

    @Transactional
    public void deleteException(Long id, Long currentUserId, boolean canDeleteAny) {
        Optional<LeaderAvailabilityException> exOpt = exceptionRepository.findById(id);
        if (exOpt.isPresent()) {
            LeaderAvailabilityException ex = exOpt.get();
            if (!canDeleteAny && !ex.getLeader().getId().equals(currentUserId)) {
                throw new AppException("Bạn không có quyền xóa khung giờ hoặc ngoại lệ của người khác", HttpStatus.FORBIDDEN);
            }
            Long leaderId = ex.getLeader().getId();
            exceptionRepository.delete(ex);
            realtimePublisher.publishToStaff("SLOT_UPDATED", id, "DELETED", null, currentUserId, List.of(leaderId));
            return;
        }

        // Fallback cho dữ liệu legacy còn ở bảng leader_interview_slots
        LeaderInterviewSlot legacy = legacySlotRepository.findById(id)
                .orElseThrow(() -> new AppException("Khung giờ hoặc ngoại lệ không tồn tại", HttpStatus.NOT_FOUND));
        if (!canDeleteAny && !legacy.getLeader().getId().equals(currentUserId)) {
            throw new AppException("Bạn không có quyền xóa khung giờ của người khác", HttpStatus.FORBIDDEN);
        }
        if (Boolean.TRUE.equals(legacy.getIsBooked())) {
            throw new AppException("Khung giờ này đã được HR đặt lịch phỏng vấn, không thể xóa", HttpStatus.BAD_REQUEST);
        }
        Long leaderId = legacy.getLeader().getId();
        legacySlotRepository.delete(legacy);
        realtimePublisher.publishToStaff("SLOT_UPDATED", id, "DELETED", null, currentUserId, List.of(leaderId));
    }

    @Transactional(readOnly = true)
    public List<AvailableSlotResponse> getAvailableSlotsForLeader(Long leaderId) {
        LocalDate today = LocalDate.now();
        LocalDate twoWeeksLater = today.plusDays(14);
        LocalTime nowTime = LocalTime.now();

        List<LeaderWeeklySchedule> allWeekly = weeklyScheduleRepository.findByLeaderIdAndIsActiveTrueOrderByDayOfWeekAscStartTimeAsc(leaderId);
        List<LeaderAvailabilityException> exceptions = exceptionRepository
                .findByLeaderIdAndExceptionDateBetweenOrderByExceptionDateAscStartTimeAsc(leaderId, today, twoWeeksLater);
        List<Interview> interviews = interviewRepository.findActiveScheduledByInterviewerBetween(
                leaderId,
                today.atStartOfDay(),
                twoWeeksLater.plusDays(1).atStartOfDay()
        );

        Map<Integer, List<LeaderWeeklySchedule>> weeklyByDay = allWeekly.stream()
                .collect(Collectors.groupingBy(LeaderWeeklySchedule::getDayOfWeek));
        Map<LocalDate, List<LeaderAvailabilityException>> exceptionsByDate = exceptions.stream()
                .collect(Collectors.groupingBy(LeaderAvailabilityException::getExceptionDate));
        Map<LocalDate, List<Interview>> interviewsByDate = interviews.stream()
                .collect(Collectors.groupingBy(i -> i.getScheduledAt().toLocalDate()));

        List<AvailableSlotResponse> result = new ArrayList<>();
        AtomicLong seq = new AtomicLong(1L);

        for (LocalDate date = today; !date.isAfter(twoWeeksLater); date = date.plusDays(1)) {
            int dow = date.getDayOfWeek().getValue();
            List<TimeWindow> openWindows = computeDayOpenWindows(
                    weeklyByDay.getOrDefault(dow, List.of()),
                    exceptionsByDate.getOrDefault(date, List.of()),
                    interviewsByDate.getOrDefault(date, List.of())
            );

            for (TimeWindow w : openWindows) {
                LocalTime effectiveStart = w.start();
                if (date.isEqual(today) && effectiveStart.isBefore(nowTime)) {
                    effectiveStart = nowTime.withSecond(0).withNano(0);
                }
                if (effectiveStart.isBefore(w.end())
                        && Duration.between(effectiveStart, w.end()).toMinutes() >= MIN_AVAILABLE_MINUTES) {
                    result.add(AvailableSlotResponse.builder()
                            .id(seq.getAndIncrement())
                            .slotDate(date)
                            .startTime(effectiveStart)
                            .endTime(w.end())
                            .source(w.source())
                            .note("WEEKLY".equals(w.source()) ? "Lịch mặc định tuần" : "Khung giờ bổ sung")
                            .build());
                }
            }
        }
        return result;
    }

    private List<TimeWindow> computeDayOpenWindows(
            List<LeaderWeeklySchedule> rules,
            List<LeaderAvailabilityException> exceptions,
            List<Interview> interviews
    ) {
        List<TimeWindow> raw = new ArrayList<>();
        for (LeaderWeeklySchedule rule : rules) {
            if (Boolean.TRUE.equals(rule.getIsActive()) && rule.getStartTime().isBefore(rule.getEndTime())) {
                raw.add(new TimeWindow(rule.getStartTime(), rule.getEndTime(), "WEEKLY", null));
            }
        }
        for (LeaderAvailabilityException ex : exceptions) {
            if ("AVAILABLE".equalsIgnoreCase(ex.getExceptionType())
                    && ex.getStartTime() != null && ex.getEndTime() != null
                    && ex.getStartTime().isBefore(ex.getEndTime())) {
                raw.add(new TimeWindow(ex.getStartTime(), ex.getEndTime(), "EXTRA", ex.getId()));
            }
        }

        List<TimeWindow> merged = mergeWindows(raw);

        // Trừ ngoại lệ BẬN
        for (LeaderAvailabilityException ex : exceptions) {
            if (!"BUSY".equalsIgnoreCase(ex.getExceptionType())) continue;
            if (Boolean.TRUE.equals(ex.getIsFullDay())) {
                return List.of();
            }
            if (ex.getStartTime() != null && ex.getEndTime() != null && ex.getStartTime().isBefore(ex.getEndTime())) {
                merged = subtractWindow(merged, ex.getStartTime(), ex.getEndTime());
            }
        }

        // Trừ các lịch phỏng vấn đã xếp (SCHEDULED / RESCHEDULED)
        for (Interview inv : interviews) {
            if ("CANCELLED".equalsIgnoreCase(inv.getStatus())) continue;
            LocalTime st = inv.getScheduledAt().toLocalTime();
            int dur = inv.getDurationMinutes() != null ? inv.getDurationMinutes() : 60;
            LocalDateTime endDt = inv.getScheduledAt().plusMinutes(dur);
            LocalTime et = endDt.toLocalDate().isAfter(inv.getScheduledAt().toLocalDate())
                    ? LocalTime.of(23, 59)
                    : endDt.toLocalTime();
            if (st.isBefore(et)) {
                merged = subtractWindow(merged, st, et);
            }
        }

        return merged.stream()
                .filter(w -> Duration.between(w.start(), w.end()).toMinutes() >= MIN_AVAILABLE_MINUTES)
                .toList();
    }

    private List<TimeWindow> mergeWindows(List<TimeWindow> input) {
        if (input.isEmpty()) return List.of();
        List<TimeWindow> sorted = input.stream()
                .sorted(Comparator.comparing(TimeWindow::start).thenComparing(TimeWindow::end))
                .toList();

        List<TimeWindow> result = new ArrayList<>();
        TimeWindow current = sorted.get(0);
        for (int i = 1; i < sorted.size(); i++) {
            TimeWindow next = sorted.get(i);
            if (!next.start().isAfter(current.end())) {
                LocalTime maxEnd = next.end().isAfter(current.end()) ? next.end() : current.end();
                String mergedSource = current.source().equals(next.source()) ? current.source() : "WEEKLY";
                Long mergedExId = Objects.equals(current.exceptionId(), next.exceptionId()) ? current.exceptionId() : null;
                current = new TimeWindow(current.start(), maxEnd, mergedSource, mergedExId);
            } else {
                result.add(current);
                current = next;
            }
        }
        result.add(current);
        return result;
    }

    private List<TimeWindow> subtractWindow(List<TimeWindow> windows, LocalTime busyStart, LocalTime busyEnd) {
        if (windows.isEmpty()) return List.of();
        List<TimeWindow> result = new ArrayList<>();
        for (TimeWindow w : windows) {
            if (!w.start().isBefore(busyEnd) || !w.end().isAfter(busyStart)) {
                result.add(w);
                continue;
            }
            if (w.start().isBefore(busyStart)) {
                result.add(new TimeWindow(w.start(), busyStart, w.source(), w.exceptionId()));
            }
            if (busyEnd.isBefore(w.end())) {
                result.add(new TimeWindow(busyEnd, w.end(), w.source(), w.exceptionId()));
            }
        }
        return result;
    }

    private List<WeeklyScheduleDayResponse> toWeeklyScheduleResponse(List<LeaderWeeklySchedule> entities) {
        Map<Integer, List<LeaderWeeklySchedule>> grouped = entities.stream()
                .collect(Collectors.groupingBy(LeaderWeeklySchedule::getDayOfWeek));

        List<WeeklyScheduleDayResponse> days = new ArrayList<>(7);
        for (int dow = 1; dow <= 7; dow++) {
            List<LeaderWeeklySchedule> list = grouped.getOrDefault(dow, List.of());
            boolean enabled = list.stream().anyMatch(s -> Boolean.TRUE.equals(s.getIsActive()));
            List<WeeklyScheduleDayResponse.TimeBlockItem> blocks = list.stream()
                    .filter(s -> Boolean.TRUE.equals(s.getIsActive()))
                    .map(s -> WeeklyScheduleDayResponse.TimeBlockItem.builder()
                            .id(s.getId())
                            .startTime(s.getStartTime())
                            .endTime(s.getEndTime())
                            .build())
                    .toList();
            days.add(WeeklyScheduleDayResponse.builder()
                    .dayOfWeek(dow)
                    .enabled(enabled)
                    .blocks(blocks)
                    .build());
        }
        return days;
    }
}
