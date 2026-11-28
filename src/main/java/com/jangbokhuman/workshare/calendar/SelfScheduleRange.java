package com.jangbokhuman.workshare.calendar;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.YearMonth;

// Staff book their own schedule ahead only up to three months after this month, so nobody books leave far ahead
// by accident. Past days stay open back to the start of service, which the employee's own work period already bounds.
@Component
@RequiredArgsConstructor
public class SelfScheduleRange {
    public static final int MONTHS = 3;

    private final WorkTime workTime;

    public YearMonth getFirstMonth(LocalDate serviceStart) {
        YearMonth thisMonth = YearMonth.from(workTime.getToday());
        if (serviceStart == null) {
            return thisMonth.minusMonths(MONTHS);
        }
        YearMonth startMonth = YearMonth.from(serviceStart);
        return startMonth.isBefore(thisMonth) ? startMonth : thisMonth;
    }

    public YearMonth getLastMonth() {
        return YearMonth.from(workTime.getToday()).plusMonths(MONTHS);
    }

    public boolean allows(LocalDate date) {
        return !YearMonth.from(date).isAfter(getLastMonth());
    }
}
