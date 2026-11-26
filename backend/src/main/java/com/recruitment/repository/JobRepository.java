package com.recruitment.repository;

import com.recruitment.entity.Job;
import com.recruitment.entity.enums.JobStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface JobRepository extends JpaRepository<Job, Long> {

    Optional<Job> findBySlug(String slug);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT j FROM Job j WHERE j.id = :id")
    Optional<Job> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT j FROM Job j WHERE j.status = com.recruitment.entity.enums.JobStatus.PUBLISHED " +
           "AND (j.deadline IS NULL OR j.deadline >= CURRENT_DATE) " +
           "AND (j.quantity IS NULL OR j.quantity <= 0 OR " +
           "(SELECT COUNT(a) FROM Application a WHERE a.job.id = j.id AND a.currentStatus = com.recruitment.entity.enums.ApplicationStatus.HIRED) < j.quantity) " +
           "AND (:keyword IS NULL OR LOWER(j.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) OR LOWER(j.description) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%'))) " +
           "AND (:departmentId IS NULL OR j.department.id = :departmentId) " +
           "AND (:location IS NULL OR LOWER(j.location) LIKE LOWER(CONCAT('%', CAST(:location AS string), '%'))) " +
           "AND (:jobLevel IS NULL OR j.jobLevel = :jobLevel) " +
           "AND (:employmentType IS NULL OR j.employmentType = :employmentType)")
    Page<Job> searchPublicJobs(
            @Param("keyword") String keyword,
            @Param("departmentId") Integer departmentId,
            @Param("location") String location,
            @Param("jobLevel") String jobLevel,
            @Param("employmentType") String employmentType,
            Pageable pageable
    );

    @Query("SELECT j FROM Job j WHERE " +
           "(:keyword IS NULL OR LOWER(j.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(COALESCE(j.requestCode, '')) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%'))) " +
           "AND (:status IS NULL OR j.status = :status) " +
           "AND (:departmentId IS NULL OR j.department.id = :departmentId) " +
           "AND (:createdById IS NULL OR j.createdBy.id = :createdById)")
    Page<Job> searchAdminJobs(
            @Param("keyword") String keyword,
            @Param("status") JobStatus status,
            @Param("departmentId") Integer departmentId,
            @Param("createdById") Long createdById,
            Pageable pageable
    );

    java.util.List<Job> findTop10ByOrderByCreatedAtDesc();

    long countByStatus(JobStatus status);
}

