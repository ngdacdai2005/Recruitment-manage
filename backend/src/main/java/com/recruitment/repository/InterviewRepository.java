package com.recruitment.repository;

import com.recruitment.entity.Interview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface InterviewRepository extends JpaRepository<Interview, Long> {
    List<Interview> findByInterviewerIdOrderByScheduledAtDesc(Long interviewerId);

    @Query("SELECT i FROM Interview i WHERE i.application.candidate.user.id = :userId ORDER BY i.scheduledAt DESC")
    List<Interview> findByCandidateUserId(@Param("userId") Long userId);

    List<Interview> findByApplicationIdOrderByScheduledAtDesc(Long applicationId);

    List<Interview> findAllByOrderByScheduledAtDesc();
    long countByStatus(String status);

    @Query("SELECT COUNT(i) FROM Interview i WHERE i.scheduledAt >= :start AND i.scheduledAt < :end")
    long countScheduledBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT i FROM Interview i " +
           "LEFT JOIN FETCH i.application a " +
           "LEFT JOIN FETCH a.candidate " +
           "LEFT JOIN FETCH a.job " +
           "LEFT JOIN FETCH i.interviewer " +
           "WHERE i.scheduledAt >= :start AND i.scheduledAt < :end " +
           "AND (i.status IS NULL OR i.status <> 'CANCELLED') " +
           "ORDER BY i.scheduledAt ASC")
    List<Interview> findActiveScheduledBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT i FROM Interview i " +
           "LEFT JOIN FETCH i.application a " +
           "LEFT JOIN FETCH a.candidate " +
           "LEFT JOIN FETCH a.job " +
           "LEFT JOIN FETCH i.interviewer " +
           "WHERE i.interviewer.id = :interviewerId " +
           "AND i.scheduledAt >= :start AND i.scheduledAt < :end " +
           "AND (i.status IS NULL OR i.status <> 'CANCELLED') " +
           "ORDER BY i.scheduledAt ASC")
    List<Interview> findActiveScheduledByInterviewerBetween(
            @Param("interviewerId") Long interviewerId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );
}
