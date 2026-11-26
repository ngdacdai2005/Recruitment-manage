package com.recruitment.controller;

import com.recruitment.dto.response.ApiResponse;
import com.recruitment.entity.Department;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.DepartmentRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/departments")
@RequiredArgsConstructor
@Tag(name = "Departments", description = "Quản lý cơ cấu phòng ban")
public class DepartmentController {

    private final DepartmentRepository departmentRepository;
    private final RealtimePublisher realtimePublisher;

    @GetMapping
    @Operation(summary = "Lấy danh sách các phòng ban đang hoạt động (Public)")
    public ResponseEntity<ApiResponse<List<Department>>> getAllActiveDepartments() {
        return ResponseEntity.ok(ApiResponse.ok(departmentRepository.findByIsActiveTrue()));
    }

    @PostMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER')")
    @Operation(summary = "Tạo phòng ban mới (Admin / HR)")
    public ResponseEntity<ApiResponse<Department>> createDepartment(@RequestBody Department department) {
        if (!StringUtils.hasText(department.getName()) || !StringUtils.hasText(department.getCode())) {
            throw new AppException("Tên phòng ban và mã phòng ban không được để trống", HttpStatus.BAD_REQUEST);
        }
        String normalizedCode = department.getCode().trim().toUpperCase();
        if (departmentRepository.findByCode(normalizedCode).isPresent()) {
            throw new AppException("Mã phòng ban đã tồn tại: " + normalizedCode, HttpStatus.CONFLICT);
        }
        department.setName(department.getName().trim());
        department.setCode(normalizedCode);
        if (department.getIsActive() == null) {
            department.setIsActive(true);
        }
        Department saved = departmentRepository.save(department);
        realtimePublisher.publishToAll("MASTER_DATA_UPDATED", saved.getId() != null ? saved.getId().longValue() : null, "DEPARTMENT_CREATED", null, null);
        return ResponseEntity.ok(ApiResponse.ok("Tạo phòng ban thành công", saved));
    }
}

