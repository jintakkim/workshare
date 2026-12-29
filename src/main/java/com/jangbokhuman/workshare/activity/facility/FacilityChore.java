package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.time.Duration;
import java.time.LocalTime;
import java.util.Arrays;

@Getter
@RequiredArgsConstructor
public enum FacilityChore {
    BOILER_ON("보일러 켜기", LocalTime.of(8, 30), LocalTime.of(9, 0)),
    SECOND_FLOOR_VIDEO("2층 영상 틀기", LocalTime.of(8, 30), LocalTime.of(9, 0)),
    BASEMENT_FAN_ON("지하 환풍기 켜기", LocalTime.of(8, 30), LocalTime.of(9, 0)),
    BOILER_OFF("보일러 끄기", LocalTime.of(15, 0), LocalTime.of(15, 30));

    public static final Duration REMINDER_INTERVAL = Duration.ofMinutes(5);
    private static final int REMINDER_COUNT = 12;

    private final String label;
    private final LocalTime openTime;
    private final LocalTime dueTime;

    public LocalTime getFirstReminderTime() {
        return dueTime.plus(REMINDER_INTERVAL);
    }

    // Twelve reminders at most, so the last one goes out an hour after the due time.
    public boolean isReminderTime(LocalTime time) {
        LocalTime firstReminderTime = getFirstReminderTime();
        return !time.isBefore(firstReminderTime)
                && time.isBefore(firstReminderTime.plus(REMINDER_INTERVAL.multipliedBy(REMINDER_COUNT)));
    }

    public static FacilityChore getByCode(String code) {
        return Arrays.stream(values())
                .filter(chore -> chore.name().equals(code))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT, "기계실 업무를 선택하세요."));
    }
}
