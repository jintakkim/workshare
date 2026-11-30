package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.config.AuthenticatedUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/sharing-shop")
@RequiredArgsConstructor
public class SharingShopApiController {
    private final SharingShopQueryService sharingShopQueryService;
    private final SharingShopTimePreferenceService sharingShopTimePreferenceService;

    @GetMapping("/days/{date}")
    public ResponseEntity<SharingShopQueryService.Day> getDay(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(sharingShopQueryService.getDay(date, principal.getEmployeeId()));
    }

    @GetMapping("/time-preference")
    public SharingShopTimePreferenceService.Settings getTimePreference(@AuthenticationPrincipal AuthenticatedUser principal) {
        return sharingShopTimePreferenceService.getTimePreferenceSettings(principal.getEmployeeId());
    }

    @PutMapping("/time-preference")
    public SharingShopTimePreferenceService.Settings saveTimePreference(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody TimePreferenceRequest request
    ) {
        sharingShopTimePreferenceService.save(principal.getEmployeeId(), request.timePreference());
        return sharingShopTimePreferenceService.getTimePreferenceSettings(principal.getEmployeeId());
    }

    public record TimePreferenceRequest(@NotNull Preference timePreference) {}
}
