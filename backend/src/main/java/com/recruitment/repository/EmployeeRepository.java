package com.recruitment.repository;

import com.recruitment.entity.Employee;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Optional;

@Repository
public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByUserId(Long userId);

    Optional<Employee> findByEmployeeCode(String employeeCode);

    boolean existsByEmployeeCode(String employeeCode);

    boolean existsByPhone(String phone);

    boolean existsByCccd(String cccd);

    @Query(value = "SELECT EXISTS(SELECT 1 FROM employees WHERE employee_code = :code)", nativeQuery = true)
    boolean existsByEmployeeCodeIncludingDeleted(@Param("code") String code);

    @Query(value = "SELECT COUNT(*) FROM employees", nativeQuery = true)
    long countAllIncludingDeleted();

    @Query(value = "SELECT EXISTS(SELECT 1 FROM employees WHERE cccd = :cccd)", nativeQuery = true)
    boolean existsByCccdIncludingDeleted(@Param("cccd") String cccd);

    @Query(value = "SELECT EXISTS(SELECT 1 FROM employees WHERE phone = :phone AND id <> :id)", nativeQuery = true)
    boolean existsByPhoneAndIdNotIncludingDeleted(@Param("phone") String phone, @Param("id") Long id);

    @Query(value = "SELECT * FROM employees WHERE user_id = :userId LIMIT 1", nativeQuery = true)
    Optional<Employee> findByUserIdIncludingDeleted(@Param("userId") Long userId);

    @Modifying
    @Query(value = "UPDATE employees SET is_delete = false, status = 1, department_id = :deptId, position_id = :posId, job_level = :jobLevel, contract_type = :contractType, contract_start_date = :contractStartDate, contract_end_date = :contractEndDate, join_date = :joinDate, profile = :profile, source_application_id = :sourceAppId, updated_at = NOW() WHERE id = :id", nativeQuery = true)
    void reactivateDeletedEmployee(
            @Param("id") Long id,
            @Param("deptId") Integer deptId,
            @Param("posId") Long posId,
            @Param("jobLevel") String jobLevel,
            @Param("contractType") String contractType,
            @Param("contractStartDate") LocalDate contractStartDate,
            @Param("contractEndDate") LocalDate contractEndDate,
            @Param("joinDate") LocalDate joinDate,
            @Param("profile") String profile,
            @Param("sourceAppId") Long sourceAppId
    );

    @Query("SELECT e FROM Employee e WHERE " +
           "(:keyword IS NULL OR LOWER(e.employeeCode) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(e.user.fullName) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(e.phone) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')) " +
           "OR LOWER(e.user.email) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%'))) " +
           "AND (:departmentId IS NULL OR e.department.id = :departmentId) " +
           "AND (:positionId IS NULL OR e.position.id = :positionId) " +
           "AND (:status IS NULL OR e.status = :status)")
    Page<Employee> searchEmployees(
            @Param("keyword") String keyword,
            @Param("departmentId") Integer departmentId,
            @Param("positionId") Long positionId,
            @Param("status") Integer status,
            Pageable pageable
    );

    long countByStatus(Integer status);
}
