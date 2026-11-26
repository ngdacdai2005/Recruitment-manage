package com.recruitment.realtime;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Quản lý kết nối SSE (SseEmitter) theo userId và phát sự kiện realtime sau khi DB commit.
 */
@Slf4j
@Service
public class RealtimeSseService {

    private static final int MAX_EMITTERS_PER_USER = 10;

    private record EmitterSession(SseEmitter emitter, String role) {}

    private final Map<Long, CopyOnWriteArrayList<EmitterSession>> sessionsByUser = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Long userId, String role) {
        SseEmitter emitter = new SseEmitter(0L);
        CopyOnWriteArrayList<EmitterSession> userSessions =
                sessionsByUser.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>());

        while (userSessions.size() >= MAX_EMITTERS_PER_USER) {
            EmitterSession oldest = userSessions.remove(0);
            completeSilently(oldest.emitter());
        }

        EmitterSession session = new EmitterSession(emitter, role);
        userSessions.add(session);

        Runnable cleanup = () -> removeSession(userId, session);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());

        try {
            emitter.send(SseEmitter.event()
                    .name("CONNECTED")
                    .data(RealtimeEvent.builder()
                            .eventType("CONNECTED")
                            .message("SSE stream established")
                            .timestamp(LocalDateTime.now())
                            .build()));
        } catch (IOException | IllegalStateException ex) {
            cleanup.run();
        }

        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onDispatchEvent(RealtimeDispatchEvent event) {
        if (event == null || event.getPayload() == null) return;

        RealtimeEvent payload = event.getPayload();
        if (event.isBroadcastAll()) {
            sessionsByUser.forEach((uid, sessions) -> sendToSessions(uid, sessions, payload, false));
            return;
        }

        Set<Long> targetUsers = event.getTargetUserIds();
        Set<String> targetRoles = event.getTargetRoles();

        sessionsByUser.forEach((uid, sessions) -> {
            boolean userMatched = targetUsers.contains(uid);
            for (EmitterSession session : sessions) {
                boolean roleMatched = !targetRoles.isEmpty() && session.role() != null && targetRoles.contains(session.role());
                if (userMatched || roleMatched) {
                    sendSingleSession(uid, session, payload, event.isCloseTargetConnections());
                }
            }
        });
    }

    @Scheduled(fixedDelay = 25000)
    public void sendHeartbeat() {
        if (sessionsByUser.isEmpty()) return;
        RealtimeEvent ping = RealtimeEvent.builder()
                .eventType("PING")
                .timestamp(LocalDateTime.now())
                .build();
        sessionsByUser.forEach((uid, sessions) -> {
            for (EmitterSession session : sessions) {
                try {
                    session.emitter().send(SseEmitter.event().name("PING").data(ping));
                } catch (IOException | IllegalStateException ex) {
                    removeSession(uid, session);
                }
            }
        });
    }

    private void sendToSessions(
            Long userId,
            List<EmitterSession> sessions,
            RealtimeEvent payload,
            boolean closeAfterSend
    ) {
        for (EmitterSession session : sessions) {
            sendSingleSession(userId, session, payload, closeAfterSend);
        }
    }

    private void sendSingleSession(
            Long userId,
            EmitterSession session,
            RealtimeEvent payload,
            boolean closeAfterSend
    ) {
        try {
            session.emitter().send(SseEmitter.event()
                    .name(payload.getEventType())
                    .data(payload));
            if (closeAfterSend) {
                completeSilently(session.emitter());
                removeSession(userId, session);
            }
        } catch (IOException | IllegalStateException ex) {
            removeSession(userId, session);
        }
    }

    private void removeSession(Long userId, EmitterSession session) {
        CopyOnWriteArrayList<EmitterSession> list = sessionsByUser.get(userId);
        if (list != null) {
            list.remove(session);
            if (list.isEmpty()) {
                sessionsByUser.remove(userId, list);
            }
        }
    }

    private void completeSilently(SseEmitter emitter) {
        try {
            emitter.complete();
        } catch (Exception ignored) {
        }
    }
}
