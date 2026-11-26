package com.recruitment.service;

import com.recruitment.dto.response.PositionResponse;
import com.recruitment.entity.Department;
import com.recruitment.entity.Position;
import com.recruitment.exception.AppException;
import com.recruitment.mapper.EmployeeMapper;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.DepartmentRepository;
import com.recruitment.repository.PositionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PositionService {

    private final PositionRepository positionRepository;
    private final DepartmentRepository departmentRepository;
    private final EmployeeMapper employeeMapper;
    private final RealtimePublisher realtimePublisher;

    public List<PositionResponse> getAllPositions() {
        return positionRepository.findAll().stream()
                .map(employeeMapper::toPositionResponse)
                .toList();
    }

    public List<PositionResponse> getPositionsByDepartment(Integer departmentId) {
        return positionRepository.findByDepartmentId(departmentId).stream()
                .map(employeeMapper::toPositionResponse)
                .toList();
    }

    public PositionResponse getPositionById(Long id) {
        Position position = positionRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy vị trí chức danh với ID: " + id, HttpStatus.NOT_FOUND));
        return employeeMapper.toPositionResponse(position);
    }

    @Transactional
    public PositionResponse createPosition(String name, String code, String description, Integer departmentId) {
        if (!StringUtils.hasText(name) || !StringUtils.hasText(code)) {
            throw new AppException("Tên chức vụ và mã chức vụ không được để trống", HttpStatus.BAD_REQUEST);
        }
        String normalizedCode = code.trim().toUpperCase();
        if (positionRepository.existsByCode(normalizedCode)) {
            throw new AppException("Mã chức danh đã tồn tại: " + normalizedCode, HttpStatus.CONFLICT);
        }

        Department department = null;
        if (departmentId != null) {
            department = departmentRepository.findById(departmentId)
                    .orElseThrow(() -> new AppException("Phòng ban không tồn tại với ID: " + departmentId, HttpStatus.NOT_FOUND));
        }

        Position position = Position.builder()
                .name(name.trim())
                .code(normalizedCode)
                .description(StringUtils.hasText(description) ? description.trim() : null)
                .department(department)
                .isActive(true)
                .build();

        Position saved = positionRepository.save(position);
        realtimePublisher.publishToAll("MASTER_DATA_UPDATED", saved.getId(), "POSITION_CREATED", null, null);
        return employeeMapper.toPositionResponse(saved);
    }

    @Transactional
    public PositionResponse updatePosition(Long id, String name, String code, String description, Integer departmentId) {
        if (!StringUtils.hasText(name) || !StringUtils.hasText(code)) {
            throw new AppException("Tên chức vụ và mã chức vụ không được để trống", HttpStatus.BAD_REQUEST);
        }
        Position position = positionRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy vị trí chức danh với ID: " + id, HttpStatus.NOT_FOUND));

        String normalizedCode = code.trim().toUpperCase();
        if (positionRepository.existsByCodeAndIdNot(normalizedCode, id)) {
            throw new AppException("Mã chức danh đã tồn tại: " + normalizedCode, HttpStatus.CONFLICT);
        }

        Department department = null;
        if (departmentId != null) {
            department = departmentRepository.findById(departmentId)
                    .orElseThrow(() -> new AppException("Phòng ban không tồn tại với ID: " + departmentId, HttpStatus.NOT_FOUND));
        }

        position.setName(name.trim());
        position.setCode(normalizedCode);
        position.setDescription(StringUtils.hasText(description) ? description.trim() : null);
        position.setDepartment(department);

        Position saved = positionRepository.save(position);
        realtimePublisher.publishToAll("MASTER_DATA_UPDATED", saved.getId(), "POSITION_UPDATED", null, null);
        return employeeMapper.toPositionResponse(saved);
    }

    @Transactional
    public PositionResponse togglePositionActive(Long id) {
        Position position = positionRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy vị trí chức danh với ID: " + id, HttpStatus.NOT_FOUND));
        boolean nextActive = !Boolean.TRUE.equals(position.getIsActive());
        position.setIsActive(nextActive);
        Position saved = positionRepository.save(position);
        realtimePublisher.publishToAll("MASTER_DATA_UPDATED", saved.getId(), nextActive ? "POSITION_ACTIVATED" : "POSITION_DEACTIVATED", null, null);
        return employeeMapper.toPositionResponse(saved);
    }
}
