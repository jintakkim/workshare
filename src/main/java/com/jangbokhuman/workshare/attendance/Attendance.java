package com.jangbokhuman.workshare.attendance;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.time.LocalTime;

@Getter
@RequiredArgsConstructor
public enum Attendance {
    WORK("정상 출근", false, false),
    MORNING_HALF_DAY("오전 반차", true, false),
    AFTERNOON_HALF_DAY("오후 반차", false, true),
    HOURLY_LEAVE("시간 연차", false, false),
    VACATION("연차", true, true),
    SICK_LEAVE("병가", true, true),
    SPECIAL_LEAVE("특별휴가", true, true),
    OFFICIAL_LEAVE("공가", true, true),
    TRAINING("교육·훈련", true, true);

    public static final LocalTime DAY_START = LocalTime.of(9, 0);
    public static final LocalTime HALF_DAY_SPLIT = LocalTime.of(14, 0);
    public static final LocalTime DAY_END = LocalTime.of(18, 0);

    private final String label;
    private final boolean morningAbsent;
    private final boolean afternoonAbsent;

    public boolean isAbsent() {
        return morningAbsent && afternoonAbsent;
    }

    public boolean isHalfDay() {
        return morningAbsent != afternoonAbsent;
    }

    public boolean isHourly() {
        return this == HOURLY_LEAVE;
    }

    public boolean isMealPaid() {
        return !morningAbsent;
    }

    public boolean isTransportPaid() {
        return !isAbsent();
    }
}
