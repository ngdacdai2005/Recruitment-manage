package com.recruitment.service;

import com.recruitment.dto.request.PermissionModuleRequest;
import com.recruitment.dto.request.PermissionRequest;
import com.recruitment.dto.request.RoleGroupRequest;
import com.recruitment.dto.response.PermissionModuleResponse;
import com.recruitment.dto.response.PermissionResponse;
import com.recruitment.dto.response.RoleGroupResponse;
import com.recruitment.entity.Permission;
import com.recruitment.entity.PermissionModule;
import com.recruitment.entity.Role;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.PermissionModuleRepository;
import com.recruitment.repository.PermissionRepository;
import com.recruitment.repository.RoleRepository;
import com.recruitment.repository.UserRepository;
import com.recruitment.security.SystemPermissionRegistry;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.text.Normalizer;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoleGroupService {

    private static final Set<String> PROTECTED_ADMIN_PERMISSIONS = Set.of(
            "role_group:read",
            "role_group:update",
            "permission:read"
    );

    private final RoleRepository roleRepository;
    private final PermissionModuleRepository moduleRepository;
    private final PermissionRepository permissionRepository;
    private final UserRepository userRepository;
    private final RealtimePublisher realtimePublisher;

    @Transactional(readOnly = true)
    public List<RoleGroupResponse> getAllRoleGroups() {
        List<Role> roles = roleRepository.findAllWithPermissionsOrderByIdAsc();
        Map<Integer, Long> userCountMap = getUserCountByRoleId();
        return roles.stream()
                .map(r -> toRoleGroupResponse(r, userCountMap.getOrDefault(r.getId(), 0L)))
                .toList();
    }

    @Transactional
    public RoleGroupResponse createRoleGroup(RoleGroupRequest request) {
        String code = request.getCode().trim().toUpperCase();
        String displayName = request.getDisplayName().trim();
        String portalType = normalizePortalType(request.getPortalType());

        if (roleRepository.existsByCode(code)) {
            throw new AppException("Mã nhóm quyền đã tồn tại: " + code, HttpStatus.CONFLICT);
        }

        String roleName = buildSystemRoleName(displayName);
        if (roleRepository.existsByName(roleName)) {
            throw new AppException("Tên nhóm quyền (role) đã tồn tại: " + roleName, HttpStatus.CONFLICT);
        }

        Role role = Role.builder()
                .code(code)
                .name(roleName)
                .displayName(displayName)
                .portalType(portalType)
                .description(StringUtils.hasText(request.getDescription()) ? request.getDescription().trim() : null)
                .isSystem(false)
                .build();

        Role saved = roleRepository.save(role);
        return toRoleGroupResponse(saved, 0L);
    }

    @Transactional
    public RoleGroupResponse updateRoleGroup(Integer id, RoleGroupRequest request) {
        Role role = roleRepository.findByIdWithPermissions(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền", HttpStatus.NOT_FOUND));

        String newCode = request.getCode().trim().toUpperCase();
        if (!newCode.equals(role.getCode()) && roleRepository.existsByCode(newCode)) {
            throw new AppException("Mã nhóm quyền đã tồn tại: " + newCode, HttpStatus.CONFLICT);
        }

        if (!Boolean.TRUE.equals(role.getIsSystem())) {
            role.setCode(newCode);
            role.setPortalType(normalizePortalType(request.getPortalType()));
        }
        role.setDisplayName(request.getDisplayName().trim());
        role.setDescription(StringUtils.hasText(request.getDescription()) ? request.getDescription().trim() : null);

        Role saved = roleRepository.save(role);
        long userCount = userRepository.countByRoleId(saved.getId());
        realtimePublisher.publishRolePermissionsUpdated(saved.getName(), null);
        return toRoleGroupResponse(saved, userCount);
    }

    @Transactional
    public void deleteRoleGroup(Integer id) {
        Role role = roleRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền", HttpStatus.NOT_FOUND));

        if (Boolean.TRUE.equals(role.getIsSystem())) {
            throw new AppException("Không thể xóa nhóm quyền mặc định của hệ thống (" + role.getDisplayName() + ")", HttpStatus.BAD_REQUEST);
        }

        long userCount = userRepository.countByRoleId(id);
        if (userCount > 0) {
            throw new AppException("Không thể xóa nhóm quyền đang có " + userCount + " người dùng. Hãy chuyển người dùng sang nhóm khác trước.", HttpStatus.BAD_REQUEST);
        }

        roleRepository.delete(role);
    }

    @Transactional
    public RoleGroupResponse updateRolePermissions(Integer roleId, List<Long> permissionIds, Long actorUserId) {
        Role role = roleRepository.findByIdWithPermissions(roleId)
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền", HttpStatus.NOT_FOUND));

        Set<Long> cleanIds = permissionIds == null
                ? Set.of()
                : permissionIds.stream().filter(Objects::nonNull).collect(Collectors.toSet());

        List<Permission> selectedPermissions = cleanIds.isEmpty()
                ? List.of()
                : permissionRepository.findAllById(cleanIds);

        if ("ROLE_ADMIN".equals(role.getName())) {
            Set<String> selectedCodes = selectedPermissions.stream()
                    .map(Permission::getCode)
                    .collect(Collectors.toSet());
            for (String required : PROTECTED_ADMIN_PERMISSIONS) {
                if (!selectedCodes.contains(required)) {
                    throw new AppException("Không thể gỡ quyền quản trị cốt lõi (" + required + ") khỏi nhóm ADMIN để tránh tự khóa hệ thống", HttpStatus.BAD_REQUEST);
                }
            }
        }

        role.setPermissions(new HashSet<>(selectedPermissions));
        Role saved = roleRepository.save(role);
        long userCount = userRepository.countByRoleId(saved.getId());

        realtimePublisher.publishRolePermissionsUpdated(saved.getName(), actorUserId);
        return toRoleGroupResponse(saved, userCount);
    }

    @Transactional(readOnly = true)
    public List<PermissionResponse> getAllPermissions() {
        return permissionRepository.findAllWithModule().stream()
                .map(this::toPermissionResponse)
                .toList();
    }

    @Transactional
    public PermissionResponse createPermission(PermissionRequest request) {
        PermissionModule module = moduleRepository.findById(request.getModuleId())
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền (module)", HttpStatus.NOT_FOUND));

        String code = request.getCode().trim().toLowerCase();
        if (permissionRepository.existsByCode(code)) {
            throw new AppException("Mã quyền đã tồn tại: " + code, HttpStatus.CONFLICT);
        }

        Permission permission = Permission.builder()
                .module(module)
                .code(code)
                .nameVi(request.getNameVi().trim())
                .nameEn(request.getNameEn().trim())
                .description(StringUtils.hasText(request.getDescription()) ? request.getDescription().trim() : null)
                .isSystem(false)
                .build();

        return toPermissionResponse(permissionRepository.save(permission));
    }

    @Transactional
    public PermissionResponse updatePermission(Long id, PermissionRequest request) {
        Permission permission = permissionRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy quyền", HttpStatus.NOT_FOUND));

        PermissionModule module = moduleRepository.findById(request.getModuleId())
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền (module)", HttpStatus.NOT_FOUND));

        String newCode = request.getCode().trim().toLowerCase();
        if (!newCode.equals(permission.getCode())) {
            if (Boolean.TRUE.equals(permission.getIsSystem())) {
                throw new AppException("Không thể đổi mã code của quyền chuẩn hệ thống (" + permission.getCode() + ")", HttpStatus.BAD_REQUEST);
            }
            if (permissionRepository.existsByCode(newCode)) {
                throw new AppException("Mã quyền đã tồn tại: " + newCode, HttpStatus.CONFLICT);
            }
            permission.setCode(newCode);
        }

        permission.setModule(module);
        permission.setNameVi(request.getNameVi().trim());
        permission.setNameEn(request.getNameEn().trim());
        permission.setDescription(StringUtils.hasText(request.getDescription()) ? request.getDescription().trim() : null);

        return toPermissionResponse(permissionRepository.save(permission));
    }

    @Transactional
    public void deletePermission(Long id) {
        Permission permission = permissionRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy quyền", HttpStatus.NOT_FOUND));

        if (Boolean.TRUE.equals(permission.getIsSystem())) {
            throw new AppException("Không thể xóa quyền chuẩn hệ thống (" + permission.getCode() + ")", HttpStatus.BAD_REQUEST);
        }

        permissionRepository.delete(permission);
    }

    @Transactional
    public Map<String, Object> syncSystemPermissions() {
        int modulesAdded = 0;
        int permissionsAdded = 0;

        Map<String, PermissionModule> moduleMap = new HashMap<>();
        for (PermissionModule existing : moduleRepository.findAll()) {
            moduleMap.put(existing.getCode(), existing);
        }

        for (SystemPermissionRegistry.ModuleDef def : SystemPermissionRegistry.MODULES) {
            if (!moduleMap.containsKey(def.code())) {
                PermissionModule created = moduleRepository.save(PermissionModule.builder()
                        .code(def.code())
                        .nameVi(def.nameVi())
                        .nameEn(def.nameEn())
                        .color(def.color())
                        .sortOrder(def.sortOrder())
                        .isSystem(true)
                        .build());
                moduleMap.put(created.getCode(), created);
                modulesAdded++;
            }
        }

        Set<String> existingCodes = permissionRepository.findAll().stream()
                .map(Permission::getCode)
                .collect(Collectors.toSet());

        List<Permission> newlyCreated = new ArrayList<>();
        for (SystemPermissionRegistry.PermissionDef def : SystemPermissionRegistry.PERMISSIONS) {
            if (!existingCodes.contains(def.code())) {
                PermissionModule module = moduleMap.get(def.moduleCode());
                if (module != null) {
                    Permission saved = permissionRepository.save(Permission.builder()
                            .module(module)
                            .code(def.code())
                            .nameVi(def.nameVi())
                            .nameEn(def.nameEn())
                            .description(def.description())
                            .isSystem(true)
                            .build());
                    newlyCreated.add(saved);
                    permissionsAdded++;
                }
            }
        }

        // Tự động gán các quyền admin mới sync cho ROLE_ADMIN
        if (!newlyCreated.isEmpty()) {
            roleRepository.findByName("ROLE_ADMIN").ifPresent(adminRole -> {
                Role hydrated = roleRepository.findByIdWithPermissions(adminRole.getId()).orElse(adminRole);
                for (Permission p : newlyCreated) {
                    if (!p.getCode().startsWith("candidate_portal:")) {
                        hydrated.getPermissions().add(p);
                    }
                }
                roleRepository.save(hydrated);
                realtimePublisher.publishRolePermissionsUpdated("ROLE_ADMIN", null);
            });
        }

        return Map.of(
                "modulesAdded", modulesAdded,
                "permissionsAdded", permissionsAdded,
                "totalModules", moduleRepository.count(),
                "totalPermissions", permissionRepository.count()
        );
    }

    @Transactional(readOnly = true)
    public List<PermissionModuleResponse> getAllModules() {
        List<PermissionModule> modules = moduleRepository.findAllByOrderBySortOrderAscIdAsc();
        Map<Long, Long> countMap = permissionRepository.findAllWithModule().stream()
                .collect(Collectors.groupingBy(p -> p.getModule().getId(), Collectors.counting()));

        return modules.stream()
                .map(m -> toModuleResponse(m, countMap.getOrDefault(m.getId(), 0L)))
                .toList();
    }

    @Transactional
    public PermissionModuleResponse createModule(PermissionModuleRequest request) {
        String code = request.getCode().trim().toLowerCase().replaceAll("[^a-z0-9_]", "_");
        if (moduleRepository.existsByCode(code)) {
            throw new AppException("Mã nhóm quyền (module) đã tồn tại: " + code, HttpStatus.CONFLICT);
        }

        int nextSort = request.getSortOrder() != null
                ? request.getSortOrder()
                : (int) moduleRepository.count() + 1;

        PermissionModule module = PermissionModule.builder()
                .code(code)
                .nameVi(request.getNameVi().trim())
                .nameEn(request.getNameEn().trim())
                .color(StringUtils.hasText(request.getColor()) ? request.getColor().trim() : "indigo")
                .sortOrder(nextSort)
                .isSystem(false)
                .build();

        return toModuleResponse(moduleRepository.save(module), 0L);
    }

    @Transactional
    public PermissionModuleResponse updateModule(Long id, PermissionModuleRequest request) {
        PermissionModule module = moduleRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền (module)", HttpStatus.NOT_FOUND));

        String newCode = request.getCode().trim().toLowerCase().replaceAll("[^a-z0-9_]", "_");
        if (!newCode.equals(module.getCode())) {
            if (Boolean.TRUE.equals(module.getIsSystem())) {
                throw new AppException("Không thể đổi mã của module mặc định hệ thống", HttpStatus.BAD_REQUEST);
            }
            if (moduleRepository.existsByCode(newCode)) {
                throw new AppException("Mã nhóm quyền (module) đã tồn tại: " + newCode, HttpStatus.CONFLICT);
            }
            module.setCode(newCode);
        }

        module.setNameVi(request.getNameVi().trim());
        module.setNameEn(request.getNameEn().trim());
        if (StringUtils.hasText(request.getColor())) {
            module.setColor(request.getColor().trim());
        }
        if (request.getSortOrder() != null) {
            module.setSortOrder(request.getSortOrder());
        }

        long count = permissionRepository.countByModuleId(module.getId());
        return toModuleResponse(moduleRepository.save(module), count);
    }

    @Transactional
    public void deleteModule(Long id) {
        PermissionModule module = moduleRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy nhóm quyền (module)", HttpStatus.NOT_FOUND));

        if (Boolean.TRUE.equals(module.getIsSystem())) {
            throw new AppException("Không thể xóa module mặc định của hệ thống", HttpStatus.BAD_REQUEST);
        }

        long count = permissionRepository.countByModuleId(id);
        if (count > 0) {
            throw new AppException("Không thể xóa module đang chứa " + count + " quyền. Hãy xóa các quyền bên trong trước.", HttpStatus.BAD_REQUEST);
        }

        moduleRepository.delete(module);
    }

    private Map<Integer, Long> getUserCountByRoleId() {
        Map<Integer, Long> map = new HashMap<>();
        for (Object[] row : userRepository.countUsersGroupedByRoleId()) {
            if (row[0] instanceof Number roleId && row[1] instanceof Number cnt) {
                map.put(roleId.intValue(), cnt.longValue());
            }
        }
        return map;
    }

    private String normalizePortalType(String portalType) {
        if ("CANDIDATE".equalsIgnoreCase(portalType)) {
            return "CANDIDATE";
        }
        return "ADMIN";
    }

    private String buildSystemRoleName(String displayName) {
        String normalized = Normalizer.normalize(displayName, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("đ", "d")
                .replaceAll("Đ", "D")
                .toUpperCase()
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
        if (normalized.isEmpty()) {
            normalized = "CUSTOM_" + System.currentTimeMillis();
        }
        return normalized.startsWith("ROLE_") ? normalized : "ROLE_" + normalized;
    }

    private RoleGroupResponse toRoleGroupResponse(Role role, long userCount) {
        List<Long> permIds = role.getPermissions() == null ? List.of() :
                role.getPermissions().stream().map(Permission::getId).sorted().toList();
        List<String> permCodes = role.getPermissions() == null ? List.of() :
                role.getPermissions().stream().map(Permission::getCode).sorted().toList();

        return RoleGroupResponse.builder()
                .id(role.getId())
                .code(role.getCode())
                .name(role.getName())
                .displayName(role.getDisplayName())
                .portalType(role.getPortalType())
                .description(role.getDescription())
                .isSystem(role.getIsSystem())
                .userCount(userCount)
                .permissionIds(permIds)
                .permissionCodes(permCodes)
                .build();
    }

    private PermissionResponse toPermissionResponse(Permission p) {
        PermissionModule m = p.getModule();
        return PermissionResponse.builder()
                .id(p.getId())
                .moduleId(m != null ? m.getId() : null)
                .moduleCode(m != null ? m.getCode() : null)
                .moduleNameVi(m != null ? m.getNameVi() : null)
                .moduleNameEn(m != null ? m.getNameEn() : null)
                .code(p.getCode())
                .nameVi(p.getNameVi())
                .nameEn(p.getNameEn())
                .description(p.getDescription())
                .isSystem(p.getIsSystem())
                .build();
    }

    private PermissionModuleResponse toModuleResponse(PermissionModule m, long count) {
        return PermissionModuleResponse.builder()
                .id(m.getId())
                .code(m.getCode())
                .nameVi(m.getNameVi())
                .nameEn(m.getNameEn())
                .color(m.getColor())
                .sortOrder(m.getSortOrder())
                .isSystem(m.getIsSystem())
                .permissionCount(count)
                .build();
    }
}
