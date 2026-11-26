package com.recruitment.service;

import com.recruitment.dto.request.LeaderSlotRequest;
import com.recruitment.dto.response.LeaderSlotSummaryResponse;
import com.recruitment.entity.LeaderInterviewSlot;
import com.recruitment.entity.User;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.LeaderInterviewSlotRepository;
import com.recruitment.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class LeaderSlotService {

    private final LeaderInterviewSlotRepository slotRepository;
    private final UserRepository userRepository;
    private final RealtimePublisher realtimePublisher;

    public LeaderSlotSummaryResponse getMySlots(Long leaderId) {
        LocalDate today = LocalDate.now();
        LocalDate twoWeeksLater = today.plusDays(14);
        List<LeaderInterviewSlot> slots = slotRepository
                .findByLeaderIdAndSlotDateBetweenOrderBySlotDateAscStartTimeAsc(leaderId, today, twoWeeksLater);

        LocalTime nowTime = LocalTime.now();
        long upcoming = slots.stream()
                .filter(s -> !Boolean.TRUE.equals(s.getIsBooked()))
                .filter(s -> s.getSlotDate().isAfter(today) || (s.getSlotDate().isEqual(today) && s.getEndTime().isAfter(nowTime)))
                .count();
        long daysWithSlots = slots.stream().map(LeaderInterviewSlot::getSlotDate).distinct().count();

        return LeaderSlotSummaryResponse.builder()
                .slots(slots)
                .totalSlots(slots.size())
                .upcomingSlots(upcoming)
                .daysWithSlots(daysWithSlots)
                .build();
    }

    public List<LeaderInterviewSlot> getAvailableSlotsForLeader(Long leaderId) {
        LocalDate today = LocalDate.now();
        LocalDate twoWeeksLater = today.plusDays(14);
        return slotRepository
                .findByLeaderIdAndIsBookedFalseAndSlotDateBetweenOrderBySlotDateAscStartTimeAsc(leaderId, today, twoWeeksLater);
    }

    @Transactional
    public LeaderInterviewSlot createSlot(Long leaderId, LeaderSlotRequest req) {
        LocalDate today = LocalDate.now();
        LocalDate maxDate = today.plusDays(14);

        if (req.getSlotDate().isBefore(today)) {
            throw new AppException("Không thể đăng ký khung giờ trong quá khứ", HttpStatus.BAD_REQUEST);
        }
        if (req.getSlotDate().isAfter(maxDate)) {
            throw new AppException("Chỉ được đăng ký khung giờ phỏng vấn trong vòng 2 tuần tới", HttpStatus.BAD_REQUEST);
        }
        if (!req.getStartTime().isBefore(req.getEndTime())) {
            throw new AppException("Giờ kết thúc phải lớn hơn giờ bắt đầu", HttpStatus.BAD_REQUEST);
        }
        if (req.getSlotDate().isEqual(today) && !req.getEndTime().isAfter(LocalTime.now())) {
            throw new AppException("Khung giờ hôm nay đã trôi qua, vui lòng chọn khung giờ muộn hơn", HttpStatus.BAD_REQUEST);
        }
        if (slotRepository.existsOverlappingSlot(leaderId, req.getSlotDate(), req.getStartTime(), req.getEndTime())) {
            throw new AppException("Khung giờ này bị trùng với khung giờ bạn đã đăng ký trước đó", HttpStatus.CONFLICT);
        }

        User leader = userRepository.findById(leaderId)
                .orElseThrow(() -> new AppException("Không tìm thấy thông tin Leader", HttpStatus.NOT_FOUND));

        LeaderInterviewSlot slot = LeaderInterviewSlot.builder()
                .leader(leader)
                .slotDate(req.getSlotDate())
                .startTime(req.getStartTime())
                .endTime(req.getEndTime())
                .isBooked(false)
                .note(req.getNote())
                .build();

        LeaderInterviewSlot saved = slotRepository.save(slot);
        realtimePublisher.publishToStaff("SLOT_UPDATED", saved.getId(), "CREATED", "Đã thêm khung giờ phỏng vấn mới", leaderId, List.of(leaderId));
        return saved;
    }

    @Transactional
    public void deleteSlot(Long slotId, Long currentUserId, boolean isAdminOrHr) {
        LeaderInterviewSlot slot = slotRepository.findById(slotId)
                .orElseThrow(() -> new AppException("Khung giờ không tồn tại", HttpStatus.NOT_FOUND));

        if (!isAdminOrHr && !slot.getLeader().getId().equals(currentUserId)) {
            throw new AppException("Bạn không có quyền xóa khung giờ của người khác", HttpStatus.FORBIDDEN);
        }
        if (Boolean.TRUE.equals(slot.getIsBooked())) {
            throw new AppException("Khung giờ này đã được HR đặt lịch phỏng vấn, không thể xóa", HttpStatus.BAD_REQUEST);
        }

        Long leaderId = slot.getLeader() != null ? slot.getLeader().getId() : currentUserId;
        slotRepository.delete(slot);
        realtimePublisher.publishToStaff("SLOT_UPDATED", slotId, "DELETED", null, currentUserId, leaderId != null ? List.of(leaderId) : null);
    }
}
