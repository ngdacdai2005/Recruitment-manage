package com.recruitment.realtime;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Objects;

/**
 * Helper phát sự kiện realtime thông qua Spring ApplicationEventPublisher (đảm bảo AFTER_COMMIT).
 */
@Component
@RequiredArgsConstructor
public class RealtimePublisher {

    public static final List<String> ALL_STAFF_ROLES = List.of(
            "ROLE_ADMIN", "ROLE_SUPER_ADMIN", "ROLE_HR", "ROLE_HR_MANAGER",
            "ROLE_RECRUITER", "ROLE_LEADER", "ROLE_INTERVIEWER",
            "ROLE_DEPARTMENT_HEAD", "ROLE_TALENT_SOURCER", "ROLE_HR_ASSISTANT", "ROLE_SYSTEM_AUDITOR"
    );

    public static final List<String> HR_ADMIN_ROLES = List.of(
            "ROLE_ADMIN", "ROLE_SUPER_ADMIN", "ROLE_HR", "ROLE_HR_MANAGER", "ROLE_RECRUITER"
    );

    private final ApplicationEventPublisher eventPublisher;

    public void publishToUsers(String eventType, Long entityId, String status, String message, Long actorUserId, Collection<Long> userIds) {
        List<Long> cleanIds = userIds == null ? List.of() : userIds.stream().filter(Objects::nonNull).distinct().toList();
        if (cleanIds.isEmpty()) return;
        eventPublisher.publishEvent(new RealtimeDispatchEvent(
                buildEvent(eventType, entityId, status, message, actorUserId),
                cleanIds,
                null,
                false,
                false
        ));
    }

    public void publishToRoles(String eventType, Long entityId, String status, String message, Long actorUserId, Collection<String> roles, Collection<Long> extraUserIds) {
        List<Long> cleanIds = extraUserIds == null ? List.of() : extraUserIds.stream().filter(Objects::nonNull).distinct().toList();
        eventPublisher.publishEvent(new RealtimeDispatchEvent(
                buildEvent(eventType, entityId, status, message, actorUserId),
                cleanIds,
                roles,
                false,
                false
        ));
    }

    public void publishToStaff(String eventType, Long entityId, String status, String message, Long actorUserId, Collection<Long> extraUserIds) {
        publishToRoles(eventType, entityId, status, message, actorUserId, ALL_STAFF_ROLES, extraUserIds);
    }

    public void publishToAll(String eventType, Long entityId, String status, String message, Long actorUserId) {
        eventPublisher.publishEvent(new RealtimeDispatchEvent(
                buildEvent(eventType, entityId, status, message, actorUserId),
                null,
                null,
                true,
                false
        ));
    }

    public void forceLogoutUser(Long userId, String reason) {
        if (userId == null) return;
        eventPublisher.publishEvent(new RealtimeDispatchEvent(
                buildEvent("FORCE_LOGOUT", userId, null, reason, null),
                List.of(userId),
                null,
                false,
                true
        ));
    }

    private RealtimeEvent buildEvent(String eventType, Long entityId, String status, String message, Long actorUserId) {
        return RealtimeEvent.builder()
                .eventType(eventType)
                .entityId(entityId)
                .status(status)
                .message(message)
                .actorUserId(actorUserId)
                .timestamp(LocalDateTime.now())
                .build();
    }
}
