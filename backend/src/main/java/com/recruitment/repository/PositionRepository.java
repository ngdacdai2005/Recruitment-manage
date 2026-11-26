package com.recruitment.repository;

import com.recruitment.entity.Position;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PositionRepository extends JpaRepository<Position, Long> {
    Optional<Position> findByCode(String code);
    boolean existsByCode(String code);
    boolean existsByCodeAndIdNot(String code, Long id);
    Optional<Position> findByNameIgnoreCase(String name);
    Optional<Position> findFirstByDepartmentIdAndNameIgnoreCase(Integer departmentId, String name);
    List<Position> findByDepartmentId(Integer departmentId);
    List<Position> findByDepartmentIdAndIsActiveTrue(Integer departmentId);
    List<Position> findByIsActiveTrue();
}
