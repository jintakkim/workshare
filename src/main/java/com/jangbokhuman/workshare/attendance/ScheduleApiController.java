package com.jangbokhuman.workshare.attendance;

import java.time.LocalTime;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.config.AuthenticatedUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.lang.Nullable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class ScheduleApiController {
    private final LeaveCalendarService leaveCalendarService;
    private final LeaveHistoryService leaveHistoryService;
    private final LeaveRequestService leaveRequestService;
    private final TeamLeaveCalendarService teamLeaveCalendarService;
    private final WorkTime workTime;

    @GetMapping("/schedule")
    public List<LeaveCalendarService.ScheduleMonth> getSchedule(@AuthenticationPrincipal AuthenticatedUser principal) {
        return leaveCalendarService.getScheduleMonths(principal.getEmployeeId());
    }

    // Saving answers with the day as it now stands, and a warning when the day collides with a duty such as cafeteria support.
    @PutMapping("/schedule/days/{date}")
    public SavedDay saveDay(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody AttendanceRequest request
    ) {
        DayAttendance attendance = DayAttendance.create(request.attendance(), request.leaveStart(), request.leaveEnd());
        leaveRequestService.saveOwnSchedule(principal.getEmployeeId(), date, attendance);
        List<String> duties = leaveRequestService.findConflictingDuties(principal.getEmployeeId(), date, attendance);
        String warning = duties.isEmpty()
                ? null
                : date.getMonthValue() + "월 " + date.getDayOfMonth() + "일은 " + String.join(", ", duties)
                        + " 날이에요. 지원일을 바꾸거나 관리자에게 알려 주세요.";
        LeaveCalendarService.DayCell day = leaveCalendarService.findScheduleDay(principal.getEmployeeId(), date)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "이 날짜는 내 일정에 없어요."));
        return new SavedDay(day, warning);
    }

    @GetMapping("/leave-history")
    public LeaveHistoryService.LeaveHistory getLeaveHistory(@AuthenticationPrincipal AuthenticatedUser principal) {
        return leaveHistoryService.getHistory(principal.getEmployeeId());
    }

    @GetMapping("/team-schedule")
    public TeamLeaveCalendarService.Month getTeamSchedule(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return teamLeaveCalendarService.getCalendar(date == null ? workTime.getToday() : date);
    }

    public record AttendanceRequest(
            @NotNull Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd
    ) {}

    public record SavedDay(LeaveCalendarService.DayCell day, @Nullable String warning) {}
}
