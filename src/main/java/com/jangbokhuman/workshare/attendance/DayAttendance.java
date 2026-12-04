package com.jangbokhuman.workshare.attendance;

import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import org.springframework.lang.Nullable;

import java.time.Duration;
import java.time.LocalTime;
import java.util.Objects;

// One employee's status on one day. Leave that allows it, such as annual or sick leave, can be taken for
// some hours only: then leaveStart and leaveEnd say when the employee is away, and the rest of the day is work.
public record DayAttendance(Attendance attendance, @Nullable LocalTime leaveStart, @Nullable LocalTime leaveEnd) {
    public static final DayAttendance WORK = new DayAttendance(Attendance.WORK, null, null);
    private static final double HOURS_PER_DAY = 8.0;

    public DayAttendance {
        Objects.requireNonNull(attendance);
        if ((leaveStart == null) != (leaveEnd == null) || (leaveStart != null && !attendance.isHourlyAllowed())) {
            throw new IllegalArgumentException("시간 단위 휴가는 시작·끝 시각을 함께 가진다.");
        }
    }

    public static DayAttendance of(Attendance attendance) {
        return new DayAttendance(attendance, null, null);
    }

    public static DayAttendance create(Attendance attendance, @Nullable LocalTime leaveStart, @Nullable LocalTime leaveEnd) {
        if (attendance == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "근무 상태를 선택하세요.");
        }
        if (leaveStart == null && leaveEnd == null) {
            return of(attendance);
        }
        if (!attendance.isHourlyAllowed()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, attendance.getLabel() + "는 시간 단위로 쓸 수 없어요.");
        }
        if (leaveStart == null || leaveEnd == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "시작·끝 시각을 모두 골라주세요.");
        }
        if (!isOnTheHour(leaveStart) || !isOnTheHour(leaveEnd)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "시간은 1시간 단위로 골라주세요.");
        }
        if (!leaveStart.isBefore(leaveEnd) || leaveStart.isBefore(Attendance.DAY_START) || leaveEnd.isAfter(Attendance.DAY_END)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "시간은 09:00부터 18:00 사이로 골라주세요.");
        }
        return new DayAttendance(attendance, leaveStart, leaveEnd);
    }

    private static boolean isOnTheHour(LocalTime time) {
        return time.getMinute() == 0 && time.getSecond() == 0 && time.getNano() == 0;
    }

    public boolean isHourly() {
        return leaveStart != null;
    }

    public boolean isAwayAt(LocalTime time) {
        return isAwayDuring(time, time.plusNanos(1));
    }

    // True when any part of [from, to) falls in the time this status keeps the employee away.
    public boolean isAwayDuring(LocalTime from, LocalTime to) {
        LocalTime awayStart = getAwayStart();
        LocalTime awayEnd = getAwayEnd();
        return awayStart != null && awayEnd != null && from.isBefore(awayEnd) && awayStart.isBefore(to);
    }

    // A sharing shop shift takes a few minutes from its start, so only the start time has to be free.
    public boolean canWork(WorkPeriod period) {
        return period.getStartTime() != null && !isAwayAt(period.getStartTime());
    }

    public boolean isAbsent() {
        return !isHourly() && attendance.isAbsent();
    }

    public boolean isMealPaid() {
        return isHourly() || attendance.isMealPaid();
    }

    public boolean isTransportPaid() {
        return isHourly() || attendance.isTransportPaid();
    }

    public String getLabel() {
        if (isHourly()) {
            return "시간 " + attendance.getLabel() + " " + leaveStart + "~" + leaveEnd;
        }
        return attendance.getLabel();
    }

    public double getAnnualLeaveDays() {
        return switch (attendance) {
            case VACATION -> getLeaveDays();
            case MORNING_HALF_DAY, AFTERNOON_HALF_DAY -> 0.5;
            default -> 0.0;
        };
    }

    public double getSickLeaveDays() {
        return attendance == Attendance.SICK_LEAVE ? getLeaveDays() : 0.0;
    }

    // A whole day counts as one; hours count eight to the day.
    private double getLeaveDays() {
        if (!isHourly()) {
            return 1.0;
        }
        return Duration.between(leaveStart, leaveEnd).toMinutes() / 60.0 / HOURS_PER_DAY;
    }

    private @Nullable LocalTime getAwayStart() {
        if (isHourly()) {
            return leaveStart;
        }
        if (attendance.isMorningAbsent()) {
            return Attendance.DAY_START;
        }
        return attendance.isAfternoonAbsent() ? Attendance.HALF_DAY_SPLIT : null;
    }

    private @Nullable LocalTime getAwayEnd() {
        if (isHourly()) {
            return leaveEnd;
        }
        if (attendance.isAfternoonAbsent()) {
            return Attendance.DAY_END;
        }
        return attendance.isMorningAbsent() ? Attendance.HALF_DAY_SPLIT : null;
    }
}
