package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.attendance.DayAttendance;

public record SharingShopWorker(Long id, String name, DayAttendance attendance, Preference preference, boolean facilitySupport) {
    public Worker toWorker() {
        return new Worker(id, name, attendance);
    }
}
