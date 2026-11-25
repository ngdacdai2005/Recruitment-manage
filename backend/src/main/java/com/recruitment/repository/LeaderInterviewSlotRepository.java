package com.recruitment.repository;

import com.recruitment.entity.LeaderInterviewSlot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface LeaderInterviewSlotRepository extends JpaRepository<LeaderInterviewSlot, Long> {

    Optional<LeaderInterviewSlot> findByInterviewId(Long interviewId);

    List<LeaderInterviewSlot> findByLeaderIdAndSlotDateBetweenOrderBySlotDateAscStartTimeAsc(
            Long leaderId, LocalDate startDate, LocalDate endDate);

    List<LeaderInterviewSlot> findByLeaderIdAndIsBookedFalseAndSlotDateBetweenOrderBySlotDateAscStartTimeAsc(
            Long leaderId, LocalDate startDate, LocalDate endDate);

    @Query("SELECT COUNT(s) > 0 FROM LeaderInterviewSlot s WHERE s.leader.id = :leaderId " +
           "AND s.slotDate = :slotDate AND s.startTime < :endTime AND s.endTime > :startTime")
    boolean existsOverlappingSlot(
            @Param("leaderId") Long leaderId,
            @Param("slotDate") LocalDate slotDate,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime);
}
