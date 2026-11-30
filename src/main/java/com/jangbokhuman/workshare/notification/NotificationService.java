package com.jangbokhuman.workshare.notification;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Executor;

@Slf4j
@Service
public class NotificationService {
    private final NotificationSettingService notificationSettingService;
    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final PushSender pushSender;
    private final Executor notificationExecutor;

    NotificationService(
            NotificationSettingService notificationSettingService,
            PushSubscriptionRepository pushSubscriptionRepository,
            PushSender pushSender,
            @Qualifier("notificationExecutor") Executor notificationExecutor
    ) {
        this.notificationSettingService = notificationSettingService;
        this.pushSubscriptionRepository = pushSubscriptionRepository;
        this.pushSender = pushSender;
        this.notificationExecutor = notificationExecutor;
    }

    // Sending happens off the caller's thread so a slow push service never holds up a save or a schedule.
    public void send(NotificationType type, Collection<Long> employeeIds, PushMessage message) {
        if (employeeIds.isEmpty()) {
            return;
        }
        Set<Long> recipients = Set.copyOf(employeeIds);
        notificationExecutor.execute(() -> deliver(type, recipients, message));
    }

    private void deliver(NotificationType type, Set<Long> employeeIds, PushMessage message) {
        try {
            if (!notificationSettingService.isEnabled(type)) {
                return;
            }
            List<PushSubscription> subscriptions = pushSubscriptionRepository.findByEmployeeIdIn(employeeIds);
            for (PushSubscription subscription : subscriptions) {
                if (!pushSender.send(subscription, message)) {
                    pushSubscriptionRepository.deleteByEndpoint(subscription.getEndpoint());
                }
            }
        } catch (RuntimeException error) {
            log.error("{} 알림을 보내지 못했습니다.", type.getLabel(), error);
        }
    }
}
