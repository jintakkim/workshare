package com.jangbokhuman.workshare.notification;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/notifications")
@RequiredArgsConstructor
public class NotificationAdminApiController {
    private final NotificationSettingService notificationSettingService;

    @GetMapping
    public List<NotificationSettingService.SettingView> getSettings() {
        return notificationSettingService.getSettings();
    }

    @PutMapping("/{type}")
    public List<NotificationSettingService.SettingView> changeSetting(
            @PathVariable String type,
            @Valid @RequestBody SettingChange change
    ) {
        notificationSettingService.changeEnabled(NotificationType.getByCode(type), change.enabled());
        return notificationSettingService.getSettings();
    }

    public record SettingChange(@NotNull Boolean enabled) {}
}
