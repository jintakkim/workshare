package com.jangbokhuman.workshare.notification;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

// A type with no saved row is on; the admin only stores the switches they flip.
@Service
@RequiredArgsConstructor
public class NotificationSettingService {
    private final NotificationSettingRepository notificationSettingRepository;

    @Transactional(readOnly = true)
    public boolean isEnabled(NotificationType type) {
        return notificationSettingRepository.findByType(type).map(NotificationSetting::isEnabled).orElse(true);
    }

    @Transactional(readOnly = true)
    public List<SettingView> getSettings() {
        Map<NotificationType, Boolean> saved = notificationSettingRepository.findAll().stream()
                .collect(Collectors.toMap(NotificationSetting::getType, NotificationSetting::isEnabled));
        return Arrays.stream(NotificationType.values())
                .map(type -> new SettingView(type.name(), type.getLabel(), type.getDescription(), saved.getOrDefault(type, true)))
                .toList();
    }

    @Transactional
    public void changeEnabled(NotificationType type, boolean enabled) {
        NotificationSetting setting = notificationSettingRepository.findByType(type)
                .orElseGet(() -> new NotificationSetting(type, enabled));
        setting.changeEnabled(enabled);
        notificationSettingRepository.save(setting);
    }

    public record SettingView(String code, String label, String description, boolean enabled) {}
}
