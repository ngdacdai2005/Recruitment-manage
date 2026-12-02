package com.recruitment.repository;

import com.recruitment.entity.PermissionModule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PermissionModuleRepository extends JpaRepository<PermissionModule, Long> {
    List<PermissionModule> findAllByOrderBySortOrderAscIdAsc();
    Optional<PermissionModule> findByCode(String code);
    boolean existsByCode(String code);
}
