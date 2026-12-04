package com.jangbokhuman.workshare.attendance;

import java.time.LocalTime;
import org.springframework.lang.Nullable;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeeRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LeaveHistoryService {
    private static final int FIRST_YEAR_ANNUAL_LEAVE_DAYS = 15;
    private static final int SECOND_YEAR_ANNUAL_LEAVE_DAYS = 13;
    private static final int SICK_LEAVE_DAYS = 30;

    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final WorkTime workTime;

    public LeaveHistory getHistory(Long employeeId) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "직원이 없습니다."));
        LocalDate today = workTime.getToday();
        List<Entry> entries = leaveRequestRepository.findByEmployeeIdAndWorkDateBetween(
                        employeeId,
                        employee.getActiveFrom(),
                        employee.getInactiveFrom().minusDays(1)
                )
                .stream()
                .filter(leave -> leave.getAttendance() != Attendance.WORK)
                .sorted(Comparator.comparing(LeaveRequest::getWorkDate).reversed())
                .map(leave -> new Entry(
                        leave.getWorkDate(),
                        leave.getAttendance(),
                        leave.getLeaveStart(),
                        leave.getLeaveEnd(),
                        leave.getWorkDate().isAfter(today),
                        leave.getDayAttendance().getAnnualLeaveDays(),
                        leave.getDayAttendance().getSickLeaveDays()
                ))
                .toList();
        List<Count> counts = Arrays.stream(Attendance.values())
                .filter(attendance -> attendance != Attendance.WORK)
                .map(attendance -> new Count(attendance, entries.stream().filter(entry -> entry.attendance() == attendance).count()))
                .filter(count -> count.days() > 0)
                .toList();
        // Only the service year the employee is in now is shown: its leave is what is left to plan.
        LocalDate secondYearStart = employee.getActiveFrom().plusYears(1);
        boolean firstYear = today.isBefore(secondYearStart);
        List<Entry> thisYearEntries = entries.stream()
                .filter(entry -> entry.date().isBefore(secondYearStart) == firstYear)
                .toList();
        double sickDays = entries.stream().mapToDouble(Entry::sickLeaveDays).sum();
        List<LeaveAllowance> allowances = List.of(
                firstYear
                        ? createAllowance("1년차 연가", countAnnualLeaveDays(thisYearEntries), FIRST_YEAR_ANNUAL_LEAVE_DAYS)
                        : createAllowance("2년차 연가", countAnnualLeaveDays(thisYearEntries), SECOND_YEAR_ANNUAL_LEAVE_DAYS),
                createAllowance("병가", sickDays, SICK_LEAVE_DAYS)
        );
        return new LeaveHistory(counts, entries, countAnnualLeaveDays(entries), allowances);
    }

    private double countAnnualLeaveDays(List<Entry> entries) {
        return entries.stream()
                .mapToDouble(Entry::annualLeaveDays)
                .sum();
    }

    private static LeaveAllowance createAllowance(String label, double usedDays, int limitDays) {
        return new LeaveAllowance(label, usedDays, limitDays, usedDays > limitDays);
    }

    public record Count(Attendance attendance, long days) {}

    public record Entry(
            LocalDate date,
            Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd,
            boolean upcoming,
            double annualLeaveDays,
            double sickLeaveDays
    ) {}

    // Annual leave is granted per service year (counted from the enlistment date); sick leave is a total for the whole service.
    public record LeaveAllowance(String label, double usedDays, int limitDays, boolean exceeded) {}

    public record LeaveHistory(List<Count> counts, List<Entry> entries, double annualLeaveDays, List<LeaveAllowance> allowances) {}
}
