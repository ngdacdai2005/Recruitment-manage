package com.recruitment.realtime;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Payload sự kiện realtime gửi qua Server-Sent Events (SSE).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RealtimeEvent {
    private String eventType;
    private Long entityId;
    private String status;
    private String message;
    private Long actorUserId;
    @Builder.Default
    private LocalDateTime timestamp = LocalDateTime.now();
}
