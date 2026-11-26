package com.recruitment.realtime;

import lombok.Getter;

import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Spring application event chứa thông tin định tuyến để chỉ dispatch sau khi DB commit.
 */
@Getter
public class RealtimeDispatchEvent {

    private final RealtimeEvent payload;
    private final Set<Long> targetUserIds;
    private final Set<String> targetRoles;
    private final boolean broadcastAll;
    private final boolean closeTargetConnections;

    public RealtimeDispatchEvent(
            RealtimeEvent payload,
            Collection<Long> targetUserIds,
            Collection<String> targetRoles,
            boolean broadcastAll,
            boolean closeTargetConnections
    ) {
        this.payload = payload;
        this.targetUserIds = targetUserIds != null ? new HashSet<>(targetUserIds) : Collections.emptySet();
        this.targetRoles = targetRoles != null ? new HashSet<>(targetRoles) : Collections.emptySet();
        this.broadcastAll = broadcastAll;
        this.closeTargetConnections = closeTargetConnections;
    }
}
