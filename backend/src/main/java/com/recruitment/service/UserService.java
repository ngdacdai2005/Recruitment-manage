package com.recruitment.service;

import com.recruitment.entity.Role;
import com.recruitment.entity.User;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.RoleRepository;
import com.recruitment.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RealtimePublisher realtimePublisher;

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    @Transactional
    public User updateUserRole(Long userId, String roleName, Long currentUserId) {
        if (currentUserId != null && currentUserId.equals(userId)) {
            throw new AppException("Không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập", HttpStatus.BAD_REQUEST);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Người dùng không tồn tại", HttpStatus.NOT_FOUND));

        Role role = roleRepository.findByName(roleName)
                .orElseThrow(() -> new AppException("Vai trò không tồn tại", HttpStatus.BAD_REQUEST));

        user.setRole(role);
        int nextVersion = user.getTokenVersion() != null ? user.getTokenVersion() + 1 : 1;
        user.setTokenVersion(nextVersion);
        user.setRefreshTokenHash(null);
        User saved = userRepository.save(user);
        realtimePublisher.publishToStaff("USER_UPDATED", saved.getId(), role.getName(), "Vai trò tài khoản đã được cập nhật", currentUserId, null);
        realtimePublisher.forceLogoutUser(saved.getId(), "Vai trò tài khoản của bạn đã thay đổi. Vui lòng đăng nhập lại.");
        return saved;
    }

    @Transactional
    public User toggleUserActive(Long userId, Long currentUserId, boolean isAdminCaller) {
        if (currentUserId != null && currentUserId.equals(userId)) {
            throw new AppException("Không thể tự khóa tài khoản của chính mình", HttpStatus.BAD_REQUEST);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("Người dùng không tồn tại", HttpStatus.NOT_FOUND));

        String targetRole = user.getRole() != null ? user.getRole().getName() : "";
        if (!isAdminCaller && ("ROLE_ADMIN".equals(targetRole) || "ROLE_SUPER_ADMIN".equals(targetRole))) {
            throw new AppException("Chỉ Quản trị viên (Admin) mới có quyền khóa/mở khóa tài khoản Admin", HttpStatus.FORBIDDEN);
        }

        boolean nextActive = !Boolean.TRUE.equals(user.getIsActive());
        user.setIsActive(nextActive);
        if (!nextActive) {
            int nextVersion = user.getTokenVersion() != null ? user.getTokenVersion() + 1 : 1;
            user.setTokenVersion(nextVersion);
            user.setRefreshTokenHash(null);
        }
        User saved = userRepository.save(user);
        realtimePublisher.publishToStaff("USER_UPDATED", saved.getId(), nextActive ? "ACTIVE" : "LOCKED", null, currentUserId, null);
        if (!nextActive) {
            realtimePublisher.forceLogoutUser(saved.getId(), "Tài khoản của bạn đã bị khóa bởi quản trị viên.");
        }
        return saved;
    }
}

