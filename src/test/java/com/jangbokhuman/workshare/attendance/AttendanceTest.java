package com.jangbokhuman.workshare.attendance;

import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.common.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalTime;

class AttendanceTest {
    @ParameterizedTest
    @CsvSource({
        "WORK,true,true",
        "MORNING_HALF_DAY,false,true",
        "AFTERNOON_HALF_DAY,true,false",
        "VACATION,false,false",
        "SICK_LEAVE,false,false"
    })
    void attendanceDeterminesTheAvailableShift(Attendance attendance, boolean morning, boolean evening) {
        Worker worker = new Worker(1L, "직원", DayAttendance.of(attendance));
        assertThat(worker.canWork(WorkPeriod.MORNING)).isEqualTo(morning);
        assertThat(worker.canWork(WorkPeriod.EVENING)).isEqualTo(evening);
        assertThat(worker.canWork(WorkPeriod.UNSPECIFIED)).isFalse();
        assertThat(attendance.isAbsent()).isEqualTo(!morning && !evening);
        assertThat(attendance.isHalfDay()).isEqualTo(morning != evening);
        assertThat(WorkPeriod.MORNING.getStartTime()).isEqualTo(LocalTime.of(9, 0));
        assertThat(WorkPeriod.EVENING.getStartTime()).isEqualTo(LocalTime.of(16, 0));
    }

    @ParameterizedTest
    @CsvSource({
        "09:00,10:00,false,true",
        "10:00,12:00,true,true",
        "14:00,16:00,true,true",
        "15:00,17:00,true,false",
        "09:00,18:00,false,false"
    })
    void hourlyLeaveOnlyKeepsSomeoneOffAShiftThatStartsWhileTheyAreAway(
            LocalTime start,
            LocalTime end,
            boolean morning,
            boolean evening
    ) {
        DayAttendance attendance = DayAttendance.create(Attendance.VACATION, start, end);
        assertThat(attendance.canWork(WorkPeriod.MORNING)).isEqualTo(morning);
        assertThat(attendance.canWork(WorkPeriod.EVENING)).isEqualTo(evening);
        assertThat(attendance.isAbsent()).isFalse();
        assertThat(attendance.isMealPaid()).isTrue();
        assertThat(attendance.isTransportPaid()).isTrue();
    }

    @Test
    void hourlyLeaveCountsEightHoursAsOneDay() {
        assertThat(DayAttendance.create(Attendance.VACATION, LocalTime.of(10, 0), LocalTime.of(12, 0)).getAnnualLeaveDays())
                .isEqualTo(0.25);
        assertThat(DayAttendance.create(Attendance.VACATION, LocalTime.of(10, 0), LocalTime.of(12, 0)).getLabel())
                .isEqualTo("시간 연차 10:00~12:00");
        assertThat(DayAttendance.create(Attendance.SICK_LEAVE, LocalTime.of(13, 0), LocalTime.of(17, 0)).getSickLeaveDays())
                .isEqualTo(0.5);
        assertThat(DayAttendance.create(Attendance.SICK_LEAVE, LocalTime.of(13, 0), LocalTime.of(17, 0)).getLabel())
                .isEqualTo("시간 병가 13:00~17:00");
        assertThat(DayAttendance.of(Attendance.MORNING_HALF_DAY).getAnnualLeaveDays()).isEqualTo(0.5);
    }

    @Test
    void hoursMustBeWholeHoursInsideTheWorkingDayAndOnlyForAnnualOrSickLeave() {
        assertThatThrownBy(() -> DayAttendance.create(Attendance.VACATION, LocalTime.of(10, 0), null))
                .isInstanceOf(BusinessException.class)
                .hasMessage("시작·끝 시각을 모두 골라주세요.");
        assertThatThrownBy(() -> DayAttendance.create(Attendance.VACATION, LocalTime.of(9, 30), LocalTime.of(11, 0)))
                .hasMessage("시간은 1시간 단위로 골라주세요.");
        assertThatThrownBy(() -> DayAttendance.create(Attendance.VACATION, LocalTime.of(8, 0), LocalTime.of(10, 0)))
                .hasMessage("시간은 09:00부터 18:00 사이로 골라주세요.");
        assertThatThrownBy(() -> DayAttendance.create(Attendance.SICK_LEAVE, LocalTime.of(11, 0), LocalTime.of(11, 0)))
                .hasMessage("시간은 09:00부터 18:00 사이로 골라주세요.");
        assertThatThrownBy(() -> DayAttendance.create(Attendance.SPECIAL_LEAVE, LocalTime.of(9, 0), LocalTime.of(10, 0)))
                .hasMessage("특별휴가는 시간 단위로 쓸 수 없어요.");
        assertThat(DayAttendance.create(Attendance.VACATION, null, null)).isEqualTo(DayAttendance.of(Attendance.VACATION));
    }
}
