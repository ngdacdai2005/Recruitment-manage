package com.recruitment.controller;

import com.recruitment.dto.request.PermissionModuleRequest;
import com.recruitment.dto.request.PermissionRequest;
import com.recruitment.dto.request.RoleGroupRequest;
import com.recruitment.dto.request.UpdateRolePermissionsRequest;
import com.recruitment.dto.response.ApiResponse;
import com.recruitment.dto.response.PermissionModuleResponse;
import com.recruitment.dto.response.PermissionResponse;
import com.recruitment.dto.response.RoleGroupResponse;
import com.recruitment.security.CustomUserDetails;
import com.recruitment.service.RoleGroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
@Tag(name = "Soft RBAC Management", description = "Quản lý nhóm quyền, quyền và module phân quyền mềm")
public class RoleGroupController {

    private final RoleGroupService roleGroupService;

    // ==================== ROLE GROUPS (CỘT TRÁI + TAB 1) ====================

    @GetMapping("/role-groups")
    @PreAuthorize("hasAnyAuthority('role_group:read', 'user:read', 'user:update_role')")
    @Operation(summary = "Lấy danh sách nhóm quyền kèm số lượng người dùng và danh sách quyền")
    public ResponseEntity<ApiResponse<List<RoleGroupResponse>>> getAllRoleGroups() {
        return ResponseEntity.ok(ApiResponse.ok(roleGroupService.getAllRoleGroups()));
    }

    @PostMapping("/role-groups")
    @PreAuthorize("hasAuthority('role_group:create')")
    @Operation(summary = "Tạo nhóm quyền (vai trò) mới")
    public ResponseEntity<ApiResponse<RoleGroupResponse>> createRoleGroup(
            @Valid @RequestBody RoleGroupRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Tạo nhóm quyền thành công", roleGroupService.createRoleGroup(request)));
    }

    @PutMapping("/role-groups/{id}")
    @PreAuthorize("hasAuthority('role_group:update')")
    @Operation(summary = "Cập nhật thông tin nhóm quyền")
    public ResponseEntity<ApiResponse<RoleGroupResponse>> updateRoleGroup(
            @PathVariable Integer id,
            @Valid @RequestBody RoleGroupRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật nhóm quyền thành công", roleGroupService.updateRoleGroup(id, request)));
    }

    @DeleteMapping("/role-groups/{id}")
    @PreAuthorize("hasAuthority('role_group:delete')")
    @Operation(summary = "Xóa nhóm quyền tùy chỉnh")
    public ResponseEntity<ApiResponse<Void>> deleteRoleGroup(@PathVariable Integer id) {
        roleGroupService.deleteRoleGroup(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa nhóm quyền thành công", null));
    }

    @PutMapping("/role-groups/{id}/permissions")
    @PreAuthorize("hasAuthority('role_group:update')")
    @Operation(summary = "Lưu danh sách quyền thuộc nhóm quyền")
    public ResponseEntity<ApiResponse<RoleGroupResponse>> updateRolePermissions(
            @PathVariable Integer id,
            @RequestBody UpdateRolePermissionsRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long actorId = userDetails != null ? userDetails.getId() : null;
        RoleGroupResponse updated = roleGroupService.updateRolePermissions(id, request.getPermissionIds(), actorId);
        return ResponseEntity.ok(ApiResponse.ok("Lưu thay đổi quyền cho nhóm thành công", updated));
    }

    // ==================== PERMISSIONS (TAB 2) ====================

    @GetMapping("/permissions")
    @PreAuthorize("hasAnyAuthority('role_group:read', 'permission:read')")
    @Operation(summary = "Lấy danh sách tất cả quyền trong hệ thống")
    public ResponseEntity<ApiResponse<List<PermissionResponse>>> getAllPermissions() {
        return ResponseEntity.ok(ApiResponse.ok(roleGroupService.getAllPermissions()));
    }

    @PostMapping("/permissions")
    @PreAuthorize("hasAuthority('permission:create')")
    @Operation(summary = "Thêm mới quyền vào hệ thống")
    public ResponseEntity<ApiResponse<PermissionResponse>> createPermission(
            @Valid @RequestBody PermissionRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Thêm quyền thành công", roleGroupService.createPermission(request)));
    }

    @PutMapping("/permissions/{id}")
    @PreAuthorize("hasAuthority('permission:update')")
    @Operation(summary = "Cập nhật thông tin quyền")
    public ResponseEntity<ApiResponse<PermissionResponse>> updatePermission(
            @PathVariable Long id,
            @Valid @RequestBody PermissionRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật quyền thành công", roleGroupService.updatePermission(id, request)));
    }

    @DeleteMapping("/permissions/{id}")
    @PreAuthorize("hasAuthority('permission:delete')")
    @Operation(summary = "Xóa quyền tùy chỉnh")
    public ResponseEntity<ApiResponse<Void>> deletePermission(@PathVariable Long id) {
        roleGroupService.deletePermission(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa quyền thành công", null));
    }

    @PostMapping("/permissions/sync")
    @PreAuthorize("hasAuthority('permission:sync')")
    @Operation(summary = "Đồng bộ danh mục quyền chuẩn của hệ thống")
    public ResponseEntity<ApiResponse<Map<String, Object>>> syncPermissions() {
        return ResponseEntity.ok(ApiResponse.ok("Đồng bộ quyền thành công", roleGroupService.syncSystemPermissions()));
    }

    // ==================== PERMISSION MODULES (TAB 3) ====================

    @GetMapping("/permission-modules")
    @PreAuthorize("hasAnyAuthority('role_group:read', 'permission:read', 'permission_module:manage')")
    @Operation(summary = "Lấy danh sách nhóm quyền (module)")
    public ResponseEntity<ApiResponse<List<PermissionModuleResponse>>> getAllModules() {
        return ResponseEntity.ok(ApiResponse.ok(roleGroupService.getAllModules()));
    }

    @PostMapping("/permission-modules")
    @PreAuthorize("hasAuthority('permission_module:manage')")
    @Operation(summary = "Thêm nhóm quyền (module) mới")
    public ResponseEntity<ApiResponse<PermissionModuleResponse>> createModule(
            @Valid @RequestBody PermissionModuleRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Thêm nhóm quyền (module) thành công", roleGroupService.createModule(request)));
    }

    @PutMapping("/permission-modules/{id}")
    @PreAuthorize("hasAuthority('permission_module:manage')")
    @Operation(summary = "Cập nhật nhóm quyền (module)")
    public ResponseEntity<ApiResponse<PermissionModuleResponse>> updateModule(
            @PathVariable Long id,
            @Valid @RequestBody PermissionModuleRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật nhóm quyền (module) thành công", roleGroupService.updateModule(id, request)));
    }

    @DeleteMapping("/permission-modules/{id}")
    @PreAuthorize("hasAuthority('permission_module:manage')")
    @Operation(summary = "Xóa nhóm quyền (module)")
    public ResponseEntity<ApiResponse<Void>> deleteModule(@PathVariable Long id) {
        roleGroupService.deleteModule(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa nhóm quyền (module) thành công", null));
    }
}
