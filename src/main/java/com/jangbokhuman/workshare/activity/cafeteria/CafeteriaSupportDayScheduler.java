package com.jangbokhuman.workshare.activity.cafeteria;

import lombok.RequiredArgsConstructor;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CafeteriaSupportDayScheduler {
    private final CafeteriaSupportDayAnnouncer cafeteriaSupportDayAnnouncer;

    @Scheduled(cron = "0 55 8 * * *", zone = "${app.zone}")
    public void announceToday() {
        cafeteriaSupportDayAnnouncer.announceToday();
    }
}
