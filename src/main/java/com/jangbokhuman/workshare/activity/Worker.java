package com.jangbokhuman.workshare.activity;

import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.attendance.DayAttendance;

public record Worker(Long id, String name, DayAttendance attendance) {
    public boolean canWork(WorkPeriod period) {
        return attendance.canWork(period);
    }
}
