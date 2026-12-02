package com.recruitment.repository;

import com.recruitment.entity.LeaderAvailabilityException;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface LeaderAvailabilityExceptionRepository extends JpaRepository<LeaderAvailabilityException, Long> {
    List<LeaderAvailabilityException> findByLeaderIdAndExceptionDateBetweenOrderByExceptionDateAscStartTimeAsc(
            Long leaderId, LocalDate startDate, LocalDate endDate
    );
}
