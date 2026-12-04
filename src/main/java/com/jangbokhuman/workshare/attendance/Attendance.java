package com.jangbokhuman.workshare.attendance;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.time.LocalTime;

@Getter
@RequiredArgsConstructor
public enum Attendance {
    WORK("정상 출근", false, false, false),
    MORNING_HALF_DAY("오전 반차", true, false, false),
    AFTERNOON_HALF_DAY("오후 반차", false, true, false),
    VACATION("연차", true, true, true),
    SICK_LEAVE("병가", true, true, true),
    SPECIAL_LEAVE("특별휴가", true, true, false),
    OFFICIAL_LEAVE("공가", true, true, false),
    TRAINING("교육·훈련", true, true, false);

    public static final LocalTime DAY_START = LocalTime.of(9, 0);
    public static final LocalTime HALF_DAY_SPLIT = LocalTime.of(14, 0);
    public static final LocalTime DAY_END = LocalTime.of(18, 0);

    private final String label;
    private final boolean morningAbsent;
    private final boolean afternoonAbsent;
    // Whether this kind of leave can also be taken for some hours of the day instead of the whole day.
    private final boolean hourlyAllowed;

    public boolean isAbsent() {
        return morningAbsent && afternoonAbsent;
    }

    public boolean isHalfDay() {
        return morningAbsent != afternoonAbsent;
    }

    public boolean isMealPaid() {
        return !morningAbsent;
    }

    public boolean isTransportPaid() {
        return !isAbsent();
    }
}
