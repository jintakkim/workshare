package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.config.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/facility-chores")
@RequiredArgsConstructor
public class FacilityChoreApiController {
    private final FacilityChoreService facilityChoreService;

    @GetMapping
    public FacilityChoreService.Board getBoard(@AuthenticationPrincipal AuthenticatedUser user) {
        return facilityChoreService.getBoard(user.isAdmin() ? null : user.getEmployeeId());
    }

    @PostMapping("/{chore}/completions")
    public FacilityChoreService.Board complete(@PathVariable String chore, @AuthenticationPrincipal AuthenticatedUser user) {
        facilityChoreService.complete(user.getEmployeeId(), FacilityChore.getByCode(chore));
        return facilityChoreService.getBoard(user.getEmployeeId());
    }
}
