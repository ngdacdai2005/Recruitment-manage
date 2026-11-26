package com.recruitment.service;

import com.recruitment.dto.request.CreateEmployeeRequest;
import com.recruitment.dto.request.UpdateEmployeeRequest;
import com.recruitment.dto.response.EmployeeResponse;
import com.recruitment.dto.response.PageResponse;
import com.recruitment.entity.Application;
import com.recruitment.entity.Candidate;
import com.recruitment.entity.Department;
import com.recruitment.entity.Employee;
import com.recruitment.entity.Job;
import com.recruitment.entity.Position;
import com.recruitment.entity.Role;
import com.recruitment.entity.User;
import com.recruitment.entity.enums.ContractType;
import com.recruitment.entity.enums.Gender;
import com.recruitment.exception.AppException;
import com.recruitment.mapper.EmployeeMapper;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.DepartmentRepository;
import com.recruitment.repository.EmployeeRepository;
import com.recruitment.repository.PositionRepository;
import com.recruitment.repository.RoleRepository;
import com.recruitment.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmployeeMapper employeeMapper;
    private final RealtimePublisher realtimePublisher;

    public PageResponse<EmployeeResponse> getEmployees(
            String keyword,
            Integer departmentId,
            Long positionId,
            Integer status,
            Pageable pageable
    ) {
        Page<Employee> page = employeeRepository.searchEmployees(
                StringUtils.hasText(keyword) ? keyword.trim() : null,
                departmentId,
                positionId,
                status,
                pageable
        );

        List<EmployeeResponse> content = page.getContent().stream()
                .map(employeeMapper::toResponse)
                .toList();

        return PageResponse.<EmployeeResponse>builder()
                .content(content)
                .pageNo(page.getNumber())
                .pageSize(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }

    public EmployeeResponse getEmployeeById(Long id) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhân viên với ID: " + id, HttpStatus.NOT_FOUND));
        return employeeMapper.toResponse(employee);
    }

    public EmployeeResponse getEmployeeByUserId(Long userId) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new AppException("Hồ sơ nhân sự chưa được thiết lập cho tài khoản này", HttpStatus.NOT_FOUND));
        return employeeMapper.toResponse(employee);
    }

    @Transactional
    public EmployeeResponse createEmployee(CreateEmployeeRequest request, User currentUser) {
        // 1. Kiểm tra tính duy nhất của Email, Phone, CCCD
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new AppException("Email này đã được sử dụng trong hệ thống", HttpStatus.CONFLICT);
        }

        if (employeeRepository.existsByPhone(request.getPhone())) {
            throw new AppException("Số điện thoại này đã được sử dụng cho nhân viên khác", HttpStatus.CONFLICT);
        }

        if (StringUtils.hasText(request.getCccd()) && employeeRepository.existsByCccdIncludingDeleted(request.getCccd().trim())) {
            throw new AppException("Số CCCD này đã tồn tại trong hệ thống", HttpStatus.CONFLICT);
        }

        // 2. Tự động sinh mã nhân viên nếu chưa truyền vào
        String employeeCode = request.getEmployeeCode();
        if (!StringUtils.hasText(employeeCode)) {
            employeeCode = generateUniqueEmployeeCode();
        } else if (employeeRepository.existsByEmployeeCodeIncludingDeleted(employeeCode.trim())) {
            throw new AppException("Mã nhân viên đã tồn tại: " + employeeCode, HttpStatus.CONFLICT);
        }

        // 3. Xác định Role của tài khoản
        String roleName = StringUtils.hasText(request.getRoleName()) ? request.getRoleName() : "ROLE_HR";
        Role role = roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.findByName("ROLE_HR")
                        .orElseGet(() -> roleRepository.findByName("ROLE_ADMIN")
                                .orElseThrow(() -> new AppException("Vai trò mặc định không tồn tại", HttpStatus.INTERNAL_SERVER_ERROR))));

        // 4. Tạo tài khoản User
        String rawPassword = StringUtils.hasText(request.getPassword()) ? request.getPassword() : "password123";
        User user = User.builder()
                .email(request.getEmail().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(rawPassword))
                .fullName(request.getFullName().trim())
                .phone(request.getPhone().trim())
                .avatarUrl(request.getAvatar())
                .role(role)
                .isActive(true)
                .tokenVersion(0)
                .build();
        User savedUser = userRepository.save(user);

        // 5. Xác định Phòng ban & Chức danh
        Department department = null;
        if (request.getDepartmentId() != null) {
            department = departmentRepository.findById(request.getDepartmentId())
                    .orElseThrow(() -> new AppException("Không tìm thấy phòng ban với ID: " + request.getDepartmentId(), HttpStatus.NOT_FOUND));
        }

        Position position = null;
        if (request.getPositionId() != null) {
            position = positionRepository.findById(request.getPositionId())
                    .orElseThrow(() -> new AppException("Không tìm thấy vị trí chức danh với ID: " + request.getPositionId(), HttpStatus.NOT_FOUND));
        }

        // 6. Tạo hồ sơ Employee
        Employee employee = Employee.builder()
                .user(savedUser)
                .employeeCode(employeeCode)
                .shortName(buildSafeShortName(request.getShortName(), savedUser.getFullName()))
                .phone(request.getPhone().trim())
                .gender(request.getGender())
                .dob(request.getDob())
                .address(request.getAddress())
                .avatar(request.getAvatar())
                .profile(request.getProfile())
                .cccd(StringUtils.hasText(request.getCccd()) ? request.getCccd().trim() : null)
                .cccdIssueDate(request.getCccdIssueDate())
                .cccdIssuePlace(request.getCccdIssuePlace())
                .bankAccount(request.getBankAccount())
                .bankName(request.getBankName())
                .joinDate(request.getJoinDate())
                .contractType(request.getContractType())
                .contractStartDate(request.getContractStartDate())
                .contractEndDate(request.getContractEndDate())
                .department(department)
                .position(position)
                .jobLevel(StringUtils.hasText(request.getJobLevel()) ? request.getJobLevel().trim() : null)
                .status(1)
                .isDelete(false)
                .createdBy(currentUser)
                .updatedBy(currentUser)
                .build();

        Employee savedEmployee = employeeRepository.save(employee);
        log.info("Tạo mới thành công nhân viên [{}] - Mã [{}]", savedUser.getFullName(), savedEmployee.getEmployeeCode());
        realtimePublisher.publishToStaff("EMPLOYEE_UPDATED", savedEmployee.getId(), "CREATED", "Thêm nhân viên mới: " + savedUser.getFullName(), currentUser != null ? currentUser.getId() : null, null);
        realtimePublisher.publishToStaff("USER_UPDATED", savedUser.getId(), "CREATED", null, currentUser != null ? currentUser.getId() : null, null);
        return employeeMapper.toResponse(savedEmployee);
    }

    @Transactional
    public EmployeeResponse updateEmployee(Long id, UpdateEmployeeRequest request, User currentUser) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhân viên với ID: " + id, HttpStatus.NOT_FOUND));

        // Kiểm tra trùng lặp CCCD nếu thay đổi
        if (StringUtils.hasText(request.getCccd()) && !request.getCccd().trim().equals(employee.getCccd())) {
            if (employeeRepository.existsByCccdIncludingDeleted(request.getCccd().trim())) {
                throw new AppException("Số CCCD này đã tồn tại cho nhân viên khác", HttpStatus.CONFLICT);
            }
            employee.setCccd(request.getCccd().trim());
        }

        if (StringUtils.hasText(request.getPhone())
                && employeeRepository.existsByPhoneAndIdNotIncludingDeleted(request.getPhone().trim(), id)) {
            throw new AppException("Số điện thoại này đã được sử dụng cho nhân viên khác", HttpStatus.CONFLICT);
        }

        // Cập nhật User
        User user = employee.getUser();
        user.setFullName(request.getFullName().trim());
        user.setPhone(request.getPhone().trim());
        if (StringUtils.hasText(request.getAvatar())) {
            user.setAvatarUrl(request.getAvatar());
        }
        if (request.getStatus() != null) {
            boolean active = request.getStatus() == 1;
            user.setIsActive(active);
            if (!active) {
                int nextVersion = user.getTokenVersion() != null ? user.getTokenVersion() + 1 : 1;
                user.setTokenVersion(nextVersion);
                user.setRefreshTokenHash(null);
            }
        }
        userRepository.save(user);

        // Cập nhật Employee Profile
        employee.setShortName(buildSafeShortName(request.getShortName(), employee.getUser().getFullName()));
        employee.setPhone(request.getPhone().trim());
        employee.setGender(request.getGender());
        employee.setDob(request.getDob());
        employee.setAddress(request.getAddress());
        employee.setAvatar(request.getAvatar());
        employee.setProfile(request.getProfile());
        employee.setCccdIssueDate(request.getCccdIssueDate());
        employee.setCccdIssuePlace(request.getCccdIssuePlace());
        employee.setBankAccount(request.getBankAccount());
        employee.setBankName(request.getBankName());

        if (request.getJoinDate() != null) {
            employee.setJoinDate(request.getJoinDate());
        }
        if (request.getContractType() != null) {
            employee.setContractType(request.getContractType());
        }
        employee.setContractStartDate(request.getContractStartDate());
        employee.setContractEndDate(request.getContractEndDate());

        if (request.getDepartmentId() != null) {
            Department department = departmentRepository.findById(request.getDepartmentId())
                    .orElseThrow(() -> new AppException("Không tìm thấy phòng ban với ID: " + request.getDepartmentId(), HttpStatus.NOT_FOUND));
            employee.setDepartment(department);
        }

        if (request.getPositionId() != null) {
            Position position = positionRepository.findById(request.getPositionId())
                    .orElseThrow(() -> new AppException("Không tìm thấy vị trí với ID: " + request.getPositionId(), HttpStatus.NOT_FOUND));
            employee.setPosition(position);
        }

        if (request.getJobLevel() != null) {
            employee.setJobLevel(StringUtils.hasText(request.getJobLevel()) ? request.getJobLevel().trim() : null);
        }

        if (request.getStatus() != null) {
            employee.setStatus(request.getStatus());
        }

        employee.setUpdatedBy(currentUser);
        Employee updated = employeeRepository.save(employee);
        log.info("Cập nhật thành công hồ sơ nhân viên [{}]", employee.getEmployeeCode());
        Long actorId = currentUser != null ? currentUser.getId() : null;
        realtimePublisher.publishToStaff("EMPLOYEE_UPDATED", updated.getId(), "UPDATED", null, actorId, null);
        if (request.getStatus() != null) {
            realtimePublisher.publishToStaff("USER_UPDATED", user.getId(), request.getStatus() == 1 ? "ACTIVE" : "LOCKED", null, actorId, null);
            if (request.getStatus() != 1) {
                realtimePublisher.forceLogoutUser(user.getId(), "Tài khoản nhân sự của bạn đã ngừng hoạt động.");
            }
        }
        return employeeMapper.toResponse(updated);
    }

    @Transactional
    public void deleteEmployee(Long id, User currentUser) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhân viên với ID: " + id, HttpStatus.NOT_FOUND));

        // Khóa tài khoản đăng nhập và thu hồi toàn bộ phiên JWT
        User user = employee.getUser();
        user.setIsActive(false);
        int nextVersion = user.getTokenVersion() != null ? user.getTokenVersion() + 1 : 1;
        user.setTokenVersion(nextVersion);
        user.setRefreshTokenHash(null);
        userRepository.save(user);

        // Xóa mềm hồ sơ nhân viên qua Hibernate @SQLDelete
        employeeRepository.delete(employee);
        log.info("Đã xóa mềm hồ sơ nhân viên [{}] và vô hiệu hóa tài khoản liên kết", employee.getEmployeeCode());
        Long actorId = currentUser != null ? currentUser.getId() : null;
        realtimePublisher.publishToStaff("EMPLOYEE_UPDATED", id, "DELETED", null, actorId, null);
        realtimePublisher.publishToStaff("USER_UPDATED", user.getId(), "LOCKED", null, actorId, null);
        realtimePublisher.forceLogoutUser(user.getId(), "Hồ sơ nhân sự của bạn đã bị khóa.");
    }

    @Transactional
    public Employee createEmployeeFromApplication(Application application, User currentUser) {
        Candidate candidate = application.getCandidate();
        User candidateUser = candidate.getUser();
        Job job = application.getJob();

        Department department = job.getDepartment();
        Position position = resolvePositionForJob(job, department);
        String jobLevel = StringUtils.hasText(job.getJobLevel()) ? job.getJobLevel().trim() : null;
        ContractType contractType = resolveContractTypeFromJob(job);

        LocalDate joinDate = application.getAvailableDate() != null ? application.getAvailableDate() : LocalDate.now();
        LocalDate contractEndDate = resolveContractEndDate(contractType, joinDate);
        String recruitmentProfile = buildRecruitmentProfileSummary(job);

        // Kiểm tra xem đã tồn tại hồ sơ nhân sự (kể cả đã xóa mềm) cho tài khoản này chưa
        Optional<Employee> existingOpt = employeeRepository.findByUserIdIncludingDeleted(candidateUser.getId());
        if (existingOpt.isPresent()) {
            Employee existing = existingOpt.get();
            if (Boolean.TRUE.equals(existing.getIsDelete())) {
                employeeRepository.reactivateDeletedEmployee(
                        existing.getId(),
                        department != null ? department.getId() : null,
                        position != null ? position.getId() : null,
                        jobLevel,
                        contractType.name(),
                        joinDate,
                        contractEndDate,
                        joinDate,
                        recruitmentProfile,
                        application.getId()
                );
                log.info("Kích hoạt lại hồ sơ nhân sự cũ [{}] cho ứng viên trúng tuyển lại", existing.getEmployeeCode());
                realtimePublisher.publishToStaff("EMPLOYEE_UPDATED", existing.getId(), "REACTIVATED", null, currentUser != null ? currentUser.getId() : null, null);
            } else {
                log.info("Hồ sơ nhân viên đã tồn tại cho tài khoản [{}]", candidateUser.getEmail());
            }
            return existing;
        }

        String employeeCode = generateUniqueEmployeeCode();

        String phone = StringUtils.hasText(candidate.getPhone()) ? candidate.getPhone().trim() : candidateUser.getPhone();
        if (!StringUtils.hasText(phone)) {
            phone = "090000" + String.format("%04d", candidateUser.getId() % 10000);
        }

        Employee employee = Employee.builder()
                .user(candidateUser)
                .employeeCode(employeeCode)
                .shortName(buildSafeShortName(candidate.getFullName(), candidateUser.getFullName()))
                .phone(phone)
                .gender(Gender.OTHER)
                .dob(candidate.getDateOfBirth())
                .address(candidate.getAddress())
                .avatar(candidateUser.getAvatarUrl())
                .profile(recruitmentProfile)
                .joinDate(joinDate)
                .contractType(contractType)
                .contractStartDate(joinDate)
                .contractEndDate(contractEndDate)
                .department(department)
                .position(position)
                .jobLevel(jobLevel)
                .sourceApplicationId(application.getId())
                .status(1)
                .isDelete(false)
                .createdBy(currentUser)
                .updatedBy(currentUser)
                .build();

        Employee saved = employeeRepository.save(employee);
        log.info("Tự động tạo mới hồ sơ nhân sự thành công cho ứng viên [{}] - Mã nhân viên [{}] - Chức vụ [{}] - Cấp bậc [{}]",
                candidate.getFullName(), saved.getEmployeeCode(),
                position != null ? position.getName() : "N/A", jobLevel);
        realtimePublisher.publishToStaff("EMPLOYEE_UPDATED", saved.getId(), "CREATED", "Nhân viên mới từ tuyển dụng: " + candidate.getFullName(), currentUser != null ? currentUser.getId() : null, null);
        return saved;
    }

    private Position resolvePositionForJob(Job job, Department department) {
        if (job == null) return null;
        if (job.getPosition() != null) {
            return job.getPosition();
        }
        String rawTitle = StringUtils.hasText(job.getTitle()) ? job.getTitle().trim() : null;
        if (rawTitle == null) return null;

        if (department != null) {
            Optional<Position> exactInDept = positionRepository.findFirstByDepartmentIdAndNameIgnoreCase(department.getId(), rawTitle);
            if (exactInDept.isPresent()) return exactInDept.get();
        }
        Optional<Position> exactGlobal = positionRepository.findByNameIgnoreCase(rawTitle);
        if (exactGlobal.isPresent()) return exactGlobal.get();

        // So khớp theo tên lõi (bỏ tiền tố cấp bậc & phần ghi chú trong ngoặc) trong cùng phòng ban
        String strippedTitle = stripJobTitleDecorations(rawTitle).toLowerCase();
        if (department != null && StringUtils.hasText(strippedTitle)) {
            List<Position> deptPositions = positionRepository.findByDepartmentIdAndIsActiveTrue(department.getId());
            for (Position pos : deptPositions) {
                String posNameLower = pos.getName() != null ? pos.getName().toLowerCase() : "";
                if (posNameLower.contains(strippedTitle) || strippedTitle.contains(stripParentheses(posNameLower))) {
                    return pos;
                }
            }
        }

        // Tự tạo Position mới chuẩn tên công việc nếu chưa tồn tại trong danh mục
        String cleanName = stripJobTitleDecorations(rawTitle);
        if (!StringUtils.hasText(cleanName)) cleanName = rawTitle;
        if (cleanName.length() > 100) cleanName = cleanName.substring(0, 100).trim();

        String deptPrefix = (department != null && StringUtils.hasText(department.getCode()))
                ? department.getCode().trim().toUpperCase()
                : "GEN";
        long seq = positionRepository.count() + 1;
        String code;
        do {
            code = deptPrefix + "_POS_" + seq++;
        } while (positionRepository.existsByCode(code));

        Position created = positionRepository.save(Position.builder()
                .name(cleanName)
                .code(code)
                .description("Tự động tạo từ vị trí tuyển dụng: " + rawTitle)
                .department(department)
                .isActive(true)
                .build());
        realtimePublisher.publishToAll("MASTER_DATA_UPDATED", created.getId(), "POSITION_CREATED", null, null);
        return created;
    }

    private String stripJobTitleDecorations(String title) {
        String noParens = stripParentheses(title);
        return noParens
                .replaceAll("(?i)^\\s*(intern|fresher|junior|middle|senior|lead|leader|manager|chuyên viên)\\s+", "")
                .trim();
    }

    private String stripParentheses(String text) {
        return text == null ? "" : text.replaceAll("\\([^)]*\\)", "").trim();
    }

    private ContractType resolveContractTypeFromJob(Job job) {
        if (job == null) return ContractType.PROBATION;
        if (StringUtils.hasText(job.getJobLevel()) && "intern".equalsIgnoreCase(job.getJobLevel().trim())) {
            return ContractType.INTERN;
        }
        if (StringUtils.hasText(job.getEmploymentType()) && job.getEmploymentType().toLowerCase().contains("part")) {
            return ContractType.PART_TIME;
        }
        return ContractType.PROBATION;
    }

    private LocalDate resolveContractEndDate(ContractType contractType, LocalDate joinDate) {
        if (contractType == ContractType.INTERN) return joinDate.plusMonths(3);
        if (contractType == ContractType.PROBATION) return joinDate.plusMonths(2);
        return null;
    }

    private String buildRecruitmentProfileSummary(Job job) {
        if (job == null) return null;
        StringBuilder sb = new StringBuilder("Được tuyển dụng từ vị trí: ").append(job.getTitle());
        if (StringUtils.hasText(job.getJobLevel())) {
            sb.append(" | Cấp bậc: ").append(job.getJobLevel().trim());
        }
        if (StringUtils.hasText(job.getEmploymentType())) {
            sb.append(" | Hình thức: ").append(job.getEmploymentType().trim());
        }
        return sb.toString();
    }

    private String buildSafeShortName(String preferred, String fallback) {
        String raw = StringUtils.hasText(preferred) ? preferred.trim() : (StringUtils.hasText(fallback) ? fallback.trim() : null);
        if (raw == null) return null;
        return raw.length() > 50 ? raw.substring(0, 50).trim() : raw;
    }

    private String generateUniqueEmployeeCode() {
        long count = employeeRepository.countAllIncludingDeleted() + 1;
        String code;
        do {
            code = String.format("EMP-%03d", count);
            count++;
        } while (employeeRepository.existsByEmployeeCodeIncludingDeleted(code));
        return code;
    }
}
