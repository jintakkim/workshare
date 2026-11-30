package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.common.BusinessException;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequiredArgsConstructor
public class NotificationAdminController {
    private final NotificationSettingService notificationSettingService;

    @GetMapping("/admin/notifications")
    public String showSettings(Model model) {
        model.addAttribute("section", "notifications");
        model.addAttribute("notificationSettings", notificationSettingService.getSettings());
        return "admin";
    }

    @PutMapping("/admin/notifications/{type}")
    public String changeSetting(@PathVariable String type, @RequestParam boolean enabled, RedirectAttributes flash) {
        NotificationType notificationType = NotificationType.getByCode(type);
        notificationSettingService.changeEnabled(notificationType, enabled);
        flash.addFlashAttribute("success", notificationType.getLabel() + " 알림을 " + (enabled ? "켰어요." : "껐어요."));
        return "redirect:/admin/notifications";
    }

    @ExceptionHandler(BusinessException.class)
    public String handleBusinessException(BusinessException error, RedirectAttributes flash) {
        flash.addFlashAttribute("error", error.getMessage());
        return "redirect:/admin/notifications";
    }
}
