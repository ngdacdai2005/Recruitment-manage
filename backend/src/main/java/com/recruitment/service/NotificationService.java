package com.recruitment.service;

import com.recruitment.entity.Notification;
import com.recruitment.entity.User;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.NotificationRepository;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final JavaMailSender mailSender;
    private final RealtimePublisher realtimePublisher;

    @Value("${app.mail.from:talent@company.com}")
    private String mailFrom;

    public void createNotification(User user, String title, String content, String type, String linkUrl) {
        Notification notification = Notification.builder()
                .user(user)
                .title(title)
                .content(content)
                .type(type)
                .linkUrl(linkUrl)
                .isRead(false)
                .build();
        Notification saved = notificationRepository.save(notification);
        if (user != null && user.getId() != null) {
            realtimePublisher.publishToUsers(
                    "NOTIFICATION_CREATED",
                    saved.getId(),
                    "UNREAD",
                    title,
                    null,
                    List.of(user.getId())
            );
        }
    }

    public List<Notification> getUserNotifications(Long userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public void markAsRead(Long notificationId, Long currentUserId) {
        notificationRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser() != null && n.getUser().getId().equals(currentUserId)) {
                n.setIsRead(true);
                notificationRepository.save(n);
                realtimePublisher.publishToUsers(
                        "NOTIFICATION_READ",
                        notificationId,
                        "READ",
                        null,
                        currentUserId,
                        List.of(currentUserId)
                );
            }
        });
    }

    @Transactional
    public void markAllAsRead(Long currentUserId) {
        List<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(currentUserId);
        List<Notification> unread = notifications.stream()
                .filter(n -> !Boolean.TRUE.equals(n.getIsRead()))
                .peek(n -> n.setIsRead(true))
                .toList();
        if (!unread.isEmpty()) {
            notificationRepository.saveAll(unread);
            realtimePublisher.publishToUsers(
                    "NOTIFICATION_READ",
                    null,
                    "READ_ALL",
                    null,
                    currentUserId,
                    List.of(currentUserId)
            );
        }
    }

    @Async
    public void sendEmailAsync(String to, String subject, String body) {
        if (!StringUtils.hasText(to)) return;
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(StringUtils.hasText(mailFrom) ? mailFrom : "talent@company.com");
            message.setTo(to.trim());
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Plain email sent successfully to {}", to);
        } catch (Exception ex) {
            log.warn("Could not send plain email to {}: {}. (Email log recorded in system)", to, ex.getMessage());
        }
    }

    @Async
    public void sendHtmlEmailAsync(String to, String subject, String htmlBody) {
        if (!StringUtils.hasText(to)) return;
        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            String fromAddress = StringUtils.hasText(mailFrom) ? mailFrom.trim() : "talent@company.com";
            try {
                helper.setFrom(fromAddress, "RecruitPro Tuyển Dụng");
            } catch (Exception ignored) {
                helper.setFrom(fromAddress);
            }
            helper.setTo(to.trim());
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(mimeMessage);
            log.info("HTML email sent successfully to {}", to);
        } catch (Exception ex) {
            log.warn("Could not send HTML email to {}: {}. (Email log recorded in system)", to, ex.getMessage());
        }
    }
}
