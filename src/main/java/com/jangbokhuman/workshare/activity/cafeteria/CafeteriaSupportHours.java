package com.jangbokhuman.workshare.activity.cafeteria;

import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.attendance.DayAttendance;

// Cafeteria support is morning work, so only leave that falls in the morning clashes with it.
final class CafeteriaSupportHours {
    private CafeteriaSupportHours() {
    }

    static boolean isAwayDuringSupport(DayAttendance attendance) {
        return attendance.isAwayDuring(Attendance.DAY_START, Attendance.HALF_DAY_SPLIT);
    }

    // Any day leave rules a person out when the roster is drawn up; hourly leave only when it falls in the morning.
    static boolean isUnavailable(DayAttendance attendance) {
        if (attendance.attendance().isHourly()) {
            return isAwayDuringSupport(attendance);
        }
        return attendance.attendance() != Attendance.WORK;
    }
}
