package com.recruitment.repository;

import com.recruitment.entity.LeaderWeeklySchedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LeaderWeeklyScheduleRepository extends JpaRepository<LeaderWeeklySchedule, Long> {
    List<LeaderWeeklySchedule> findByLeaderIdOrderByDayOfWeekAscStartTimeAsc(Long leaderId);
    List<LeaderWeeklySchedule> findByLeaderIdAndIsActiveTrueOrderByDayOfWeekAscStartTimeAsc(Long leaderId);
    void deleteByLeaderId(Long leaderId);
}
