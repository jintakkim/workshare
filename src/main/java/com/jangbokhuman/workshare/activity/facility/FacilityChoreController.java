package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.config.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequiredArgsConstructor
public class FacilityChoreController {
    private final FacilityChoreService facilityChoreService;

    @GetMapping("/facility-chores")
    public String showChores(@AuthenticationPrincipal AuthenticatedUser auth, Model model) {
        model.addAttribute("board", facilityChoreService.getBoard(auth.isAdmin() ? null : auth.getEmployeeId()));
        model.addAttribute("admin", auth.isAdmin());
        model.addAttribute("section", "facility-chores");
        return "facility-chores";
    }

    @PostMapping("/facility-chores/{chore}/completions")
    public String complete(@PathVariable String chore, @AuthenticationPrincipal AuthenticatedUser auth, RedirectAttributes flash) {
        FacilityChore facilityChore = FacilityChore.getByCode(chore);
        facilityChoreService.complete(auth.getEmployeeId(), facilityChore);
        flash.addFlashAttribute("success", facilityChore.getLabel() + " 완료를 기록했어요.");
        return "redirect:/facility-chores";
    }

    @ExceptionHandler(BusinessException.class)
    public String handleBusinessException(BusinessException error, RedirectAttributes flash) {
        flash.addFlashAttribute("error", error.getMessage());
        return "redirect:/facility-chores";
    }
}
