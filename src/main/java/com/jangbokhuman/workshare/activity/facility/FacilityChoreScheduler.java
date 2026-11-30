package com.jangbokhuman.workshare.activity.facility;

import lombok.RequiredArgsConstructor;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class FacilityChoreScheduler {
    private final FacilityChoreService facilityChoreService;

    @Scheduled(cron = "0 */5 * * * *", zone = "${app.zone}")
    public void remindOverdueChores() {
        facilityChoreService.remindOverdueChores();
    }
}
