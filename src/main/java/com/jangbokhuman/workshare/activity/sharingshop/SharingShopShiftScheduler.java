package com.jangbokhuman.workshare.activity.sharingshop;

import lombok.RequiredArgsConstructor;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// Times follow WorkPeriod: results are public at 08:50, the morning shift starts at 09:00 and the afternoon shift at 16:00.
@Component
@RequiredArgsConstructor
public class SharingShopShiftScheduler {
    private final SharingShopShiftAnnouncer sharingShopShiftAnnouncer;

    @Scheduled(cron = "0 50 8 * * *", zone = "${app.zone}")
    public void announceToday() {
        sharingShopShiftAnnouncer.announceToday();
    }

    @Scheduled(cron = "0 59 8 * * *", zone = "${app.zone}")
    public void remindMorningStart() {
        sharingShopShiftAnnouncer.remindMorningStart();
    }

    @Scheduled(cron = "0 59 15 * * *", zone = "${app.zone}")
    public void remindEveningStart() {
        sharingShopShiftAnnouncer.remindEveningStart();
    }
}
