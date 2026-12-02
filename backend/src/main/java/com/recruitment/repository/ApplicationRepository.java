package com.recruitment.repository;

import com.recruitment.entity.Application;
import com.recruitment.entity.enums.ApplicationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ApplicationRepository extends JpaRepository<Application, Long> {

    boolean existsByCandidateIdAndJobId(Long candidateId, Long jobId);

    List<Application> findByCandidateIdOrderByCreatedAtDesc(Long candidateId);

    @Query("SELECT a FROM Application a WHERE " +
           "(:jobId IS NULL OR a.job.id = :jobId) " +
           "AND (:status IS NULL OR a.currentStatus = :status) " +
           "AND (:leaderId IS NULL OR a.assignedLeader.id = :leaderId) " +
           "AND (:scopeUserId IS NULL OR a.assignedLeader.id = :scopeUserId " +
           "OR EXISTS (SELECT 1 FROM Interview i WHERE i.application.id = a.id AND i.interviewer.id = :scopeUserId)) " +
           "AND (:source IS NULL OR a.source = :source) " +
           "AND (:keyword IS NULL OR LOWER(a.candidate.fullName) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(a.candidate.email) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(a.job.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(COALESCE(a.job.requestCode, '')) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')))")
    Page<Application> searchAdminApplications(
            @Param("jobId") Long jobId,
            @Param("status") ApplicationStatus status,
            @Param("leaderId") Long leaderId,
            @Param("scopeUserId") Long scopeUserId,
            @Param("source") String source,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    long countByCurrentStatus(ApplicationStatus status);

    long countByJobId(Long jobId);

    long countByJobIdAndCurrentStatus(Long jobId, ApplicationStatus status);

    @Query("SELECT a.job.id, COUNT(a) FROM Application a WHERE a.job.id IN :jobIds AND a.currentStatus = :status GROUP BY a.job.id")
    List<Object[]> countByJobIdInAndCurrentStatus(@Param("jobIds") List<Long> jobIds, @Param("status") ApplicationStatus status);

    @Query("SELECT COUNT(a) FROM Application a WHERE a.job.id = :jobId AND a.currentStatus NOT IN :terminalStatuses")
    long countByJobIdAndCurrentStatusNotIn(@Param("jobId") Long jobId, @Param("terminalStatuses") List<ApplicationStatus> terminalStatuses);
}

