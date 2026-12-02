package com.recruitment.repository;

import com.recruitment.entity.Permission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PermissionRepository extends JpaRepository<Permission, Long> {
    Optional<Permission> findByCode(String code);
    boolean existsByCode(String code);
    long countByModuleId(Long moduleId);

    @Query("SELECT p FROM Permission p JOIN FETCH p.module m ORDER BY m.sortOrder ASC, m.id ASC, p.id ASC")
    List<Permission> findAllWithModule();
}
