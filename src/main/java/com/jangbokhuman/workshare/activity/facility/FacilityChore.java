package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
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
    BOILER_OFF("보일러 끄기", LocalTime.of(13, 0), LocalTime.of(13, 30));

    public static final Duration REMINDER_INTERVAL = Duration.ofMinutes(5);

    private final String label;
    private final LocalTime openTime;
    private final LocalTime dueTime;

    public LocalTime getFirstReminderTime() {
        return dueTime.plus(REMINDER_INTERVAL);
    }

    // The half of the day the chore falls in decides who is away on other work, such as morning cafeteria support.
    public WorkPeriod getPeriod() {
        return dueTime.isBefore(Attendance.HALF_DAY_SPLIT) ? WorkPeriod.MORNING : WorkPeriod.EVENING;
    }

    public static FacilityChore getByCode(String code) {
        return Arrays.stream(values())
                .filter(chore -> chore.name().equals(code))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT, "기계실 업무를 선택하세요."));
    }
}
