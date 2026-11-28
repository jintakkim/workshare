package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.config.AuthenticatedUser;
import com.jangbokhuman.workshare.config.WorkSettings;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.stream.IntStream;

@Controller
@RequiredArgsConstructor
public class SharingShopController {
    private final WorkTime workTime;
    private final WorkSettings workSettings;
    private final SharingShopTimePreferenceService sharingShopTimePreferenceService;

    @GetMapping("/sharing-shop")
    public String showSharingShop(@AuthenticationPrincipal AuthenticatedUser authenticatedUser, Model model) {
        return renderSharingShopPage(authenticatedUser, model, false);
    }

    @GetMapping("/admin/sharing-shop")
    public String showSharingShopManagement(@AuthenticationPrincipal AuthenticatedUser authenticatedUser, Model model) {
        return renderSharingShopPage(authenticatedUser, model, true);
    }

    @GetMapping("/sharing-shop/time-preference")
    public String showTimePreference(@AuthenticationPrincipal AuthenticatedUser authenticatedUser, Model model) {
        if (authenticatedUser.isAdmin()) {
            return "redirect:/sharing-shop";
        }
        model.addAttribute("admin", false);
        model.addAttribute("management", false);
        model.addAttribute("section", "sharing-preference");
        model.addAttribute("timePreferenceSettings", sharingShopTimePreferenceService.getTimePreferenceSettings(authenticatedUser.getEmployeeId()));
        model.addAttribute("timePreferenceChoices", Preference.values());
        return "sharing-shop-time-preference";
    }

    @GetMapping("/sharing-shop/allocation-rules")
    public String showAllocationRules(@AuthenticationPrincipal AuthenticatedUser authenticatedUser, Model model) {
        model.addAttribute("admin", authenticatedUser.isAdmin());
        model.addAttribute("management", authenticatedUser.isAdmin());
        model.addAttribute("section", "sharing-rules");
        model.addAttribute("leaveCutoff", workSettings.leaveCutoff());
        return "sharing-shop-allocation-rules";
    }

    @PutMapping("/sharing-shop/time-preference")
    public String saveTimePreference(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @RequestParam Preference timePreference,
            RedirectAttributes flash
    ) {
        sharingShopTimePreferenceService.save(authenticatedUser.getEmployeeId(), timePreference);
        flash.addFlashAttribute("success", "선호 시간대를 저장했어요. 다음 추첨부터 반영돼요.");
        return "redirect:/sharing-shop/time-preference";
    }

    @ExceptionHandler(BusinessException.class)
    public String handleBusinessException(BusinessException error, RedirectAttributes flash) {
        flash.addFlashAttribute("error", error.getMessage());
        return "redirect:/sharing-shop/time-preference";
    }

    private String renderSharingShopPage(AuthenticatedUser authenticatedUser, Model model, boolean management) {
        boolean admin = authenticatedUser.isAdmin();
        model.addAttribute("admin", admin);
        model.addAttribute("employeeId", admin ? null : authenticatedUser.getEmployeeId());
        model.addAttribute("management", management);
        model.addAttribute("section", "sharing");
        model.addAttribute("today", workTime.getToday());
        model.addAttribute("allocationResultTime", workSettings.allocationResultTime());
        model.addAttribute("dates", IntStream.rangeClosed(-15, 15)
                .mapToObj(offset -> workTime.getToday().plusDays(offset))
                .toList()
        );
        return "sharing-shop";
    }
}
