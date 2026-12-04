package com.jangbokhuman.workshare.attendance;

import com.jangbokhuman.workshare.calendar.BusinessCalendar;
import com.jangbokhuman.workshare.calendar.CalendarMonth;
import com.jangbokhuman.workshare.calendar.Holiday;
import com.jangbokhuman.workshare.calendar.HolidayRepository;
import com.jangbokhuman.workshare.calendar.ScheduleRecordWindow;
import com.jangbokhuman.workshare.calendar.SelfScheduleRange;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.config.WorkSettings;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeeRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LeaveCalendarService {
    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final HolidayRepository holidayRepository;
    private final BusinessCalendar businessCalendar;
    private final WorkTime workTime;
    private final ScheduleRecordWindow scheduleRecordWindow;
    private final WorkSettings workSettings;
    private final SelfScheduleRange selfScheduleRange;

    public LeaveCalendar getCalendar(LocalDate selectedDate, Long employeeId) {
        CalendarMonth calendarMonth = CalendarMonth.of(selectedDate);
        Optional<Employee> employee = employeeId == null ? Optional.empty() : employeeRepository.findById(employeeId);
        Map<LocalDate, String> holidayNames = findHolidayNames(calendarMonth);
        Map<LocalDate, DayAttendance> attendanceByDate = employee
                .map(found -> findAttendanceByDate(found.getId(), calendarMonth))
                .orElse(Map.of());
        LocalDate today = workTime.getToday();
        List<Cell> cells = calendarMonth.getGridDates().stream()
                .map(date -> new Cell(
                        date,
                        calendarMonth.contains(date),
                        date.equals(today),
                        date.equals(selectedDate),
                        BusinessCalendar.isWeekend(date) || holidayNames.containsKey(date),
                        holidayNames.get(date),
                        Optional.ofNullable(attendanceByDate.get(date)).map(DayAttendance::attendance).orElse(null),
                        Optional.ofNullable(attendanceByDate.get(date)).map(DayAttendance::leaveStart).orElse(null),
                        Optional.ofNullable(attendanceByDate.get(date)).map(DayAttendance::leaveEnd).orElse(null))
                )
                .toList();
        DayAttendance selectedAttendance = attendanceByDate.getOrDefault(selectedDate, DayAttendance.WORK);
        boolean businessDay = businessCalendar.isWorkingDay(selectedDate);
        return new LeaveCalendar(
                selectedDate,
                calendarMonth.month(),
                cells,
                employee.map(Employee::getName).orElse(null),
                employee.map(Employee::getId).orElse(null),
                selectedAttendance.attendance(),
                selectedAttendance.leaveStart(),
                selectedAttendance.leaveEnd(),
                businessDay,
                businessDay && canChangeLeave(employee, selectedDate),
                workSettings.leaveCutoff(),
                holidayNames.get(selectedDate),
                calendarMonth.getPreviousMonthStart(),
                calendarMonth.getNextMonthStart()
        );
    }

    public List<ScheduleMonth> getScheduleMonths(Long employeeId) {
        Optional<Employee> employee = employeeId == null ? Optional.empty() : employeeRepository.findById(employeeId);
        YearMonth firstMonth = selfScheduleRange.getFirstMonth(employee.map(Employee::getActiveFrom).orElse(null));
        LocalDate start = firstMonth.atDay(1);
        LocalDate end = selfScheduleRange.getLastMonth().atEndOfMonth();
        Map<LocalDate, String> holidayNames = holidayRepository.findByDateBetweenOrderByDate(start, end).stream()
                .collect(Collectors.toMap(Holiday::getDate, Holiday::getName));
        Map<LocalDate, DayAttendance> attendanceByDate = employee
                .map(found -> leaveRequestRepository.findByEmployeeIdAndWorkDateBetween(found.getId(), start, end).stream()
                        .collect(Collectors.toMap(LeaveRequest::getWorkDate, LeaveRequest::getDayAttendance)))
                .orElse(Map.of());
        LocalDate today = workTime.getToday();
        List<ScheduleMonth> months = new ArrayList<>();
        for (YearMonth month = firstMonth; !month.isAfter(selfScheduleRange.getLastMonth()); month = month.plusMonths(1)) {
            List<DayCell> cells = month.atDay(1).datesUntil(month.atEndOfMonth().plusDays(1))
                    .map(date -> {
                        boolean off = BusinessCalendar.isWeekend(date) || holidayNames.containsKey(date);
                        DayAttendance attendance = attendanceByDate.getOrDefault(date, DayAttendance.WORK);
                        return new DayCell(
                                date,
                                date.equals(today),
                                off,
                                holidayNames.get(date),
                                attendance.attendance(),
                                attendance.leaveStart(),
                                attendance.leaveEnd(),
                                !off && canChangeLeave(employee, date)
                        );
                    })
                    .toList();
            months.add(new ScheduleMonth(month, month.atDay(1).getDayOfWeek().getValue() % 7, cells));
        }
        return months;
    }

    public Optional<DayCell> findScheduleDay(Long employeeId, LocalDate date) {
        return getScheduleMonths(employeeId).stream()
                .flatMap(month -> month.cells().stream())
                .filter(cell -> cell.date().equals(date))
                .findFirst();
    }

    private Map<LocalDate, String> findHolidayNames(CalendarMonth calendarMonth) {
        return holidayRepository.findByDateBetweenOrderByDate(calendarMonth.getGridStart(), calendarMonth.getGridEnd()).stream()
                .collect(Collectors.toMap(Holiday::getDate, Holiday::getName));
    }

    private Map<LocalDate, DayAttendance> findAttendanceByDate(Long employeeId, CalendarMonth calendarMonth) {
        return leaveRequestRepository.findByEmployeeIdAndWorkDateBetween(employeeId, calendarMonth.getGridStart(), calendarMonth.getGridEnd()).stream()
                .collect(Collectors.toMap(LeaveRequest::getWorkDate, LeaveRequest::getDayAttendance));
    }

    private boolean canChangeLeave(Optional<Employee> employee, LocalDate date) {
        return scheduleRecordWindow.canChangeLeaveOn(date)
                && employee.map(found -> found.isActiveOn(date)).orElse(false);
    }

    public record DayCell(
            LocalDate date,
            boolean today,
            boolean off,
            @Nullable String holiday,
            Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd,
            boolean editable
    ) {}

    public record ScheduleMonth(YearMonth month, int leadingBlanks, List<DayCell> cells) {}

    public record Cell(
            LocalDate date,
            boolean inMonth,
            boolean today,
            boolean selected,
            boolean off,
            String holiday,
            Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd
    ) {}

    public record LeaveCalendar(
            LocalDate date,
            YearMonth month,
            List<Cell> cells,
            String myName,
            Long myId,
            Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd,
            boolean businessDay,
            boolean editable,
            LocalTime cutoff,
            String holidayName,
            LocalDate previousMonth,
            LocalDate nextMonth
    ) {}
}
