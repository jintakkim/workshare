package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.attendance.DayAttendance;
import com.jangbokhuman.workshare.activity.ActivityManagementService;
import com.jangbokhuman.workshare.activity.ActivityRegistrationService;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.attendance.LeaveCalendarService;
import com.jangbokhuman.workshare.attendance.LeaveRequestService;
import com.jangbokhuman.workshare.calendar.HolidayCalendarService;
import com.jangbokhuman.workshare.calendar.HolidayService;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.employee.RosterService;
import com.jangbokhuman.workshare.employee.WorkGroupType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.lang.Nullable;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.List;

// The administrator's screens. Responses use their own record names: the services' Cell and Month records
// would otherwise collide with other screens' types in the API description.
@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminApiController {
    private final RosterService rosterService;
    private final LeaveCalendarService leaveCalendarService;
    private final LeaveRequestService leaveRequestService;
    private final HolidayCalendarService holidayCalendarService;
    private final HolidayService holidayService;
    private final ActivityManagementService activityManagementService;
    private final ActivityRegistrationService activityRegistrationService;
    private final WorkTime workTime;

    @GetMapping("/leave")
    public AdminLeave getLeave(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Long employeeId
    ) {
        List<RosterService.EmployeeView> staff = rosterService.getEmployeeViews();
        LocalDate selectedDate = date == null ? workTime.getToday() : date;
        RosterService.EmployeeView selected = findSelectedEmployee(staff, employeeId, selectedDate);
        LeaveCalendarService.LeaveCalendar calendar = leaveCalendarService.getCalendar(selectedDate, selected == null ? null : selected.id());
        return new AdminLeave(
                staff.stream().map(employee -> new StaffOption(employee.id(), employee.name(), employee.excludedByAdmin())).toList(),
                selected == null ? null : selected.id(),
                calendar.date(),
                calendar.month(),
                calendar.cells().stream()
                        .map(cell -> new LeaveDay(
                                cell.date(),
                                cell.inMonth(),
                                cell.today(),
                                cell.selected(),
                                cell.off(),
                                cell.holiday(),
                                cell.attendance(),
                                cell.leaveStart(),
                                cell.leaveEnd()
                        ))
                        .toList(),
                calendar.attendance(),
                calendar.leaveStart(),
                calendar.leaveEnd(),
                calendar.businessDay(),
                calendar.editable(),
                calendar.cutoff(),
                calendar.previousMonth(),
                calendar.nextMonth()
        );
    }

    @PutMapping("/employees/{employeeId}/leave/{date}")
    public LeaveSaved saveLeave(
            @PathVariable Long employeeId,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody AttendanceChange request
    ) {
        DayAttendance attendance = DayAttendance.create(request.attendance(), request.leaveStart(), request.leaveEnd());
        leaveRequestService.save(employeeId, date, attendance);
        List<String> duties = leaveRequestService.findConflictingDuties(employeeId, date, attendance);
        String warning = duties.isEmpty()
                ? null
                : rosterService.getEmployeeView(employeeId).name() + " 님은 " + date.getMonthValue() + "월 "
                        + date.getDayOfMonth() + "일 " + String.join(", ", duties) + " 명단에 있어요. 대신 갈 사람을 정해주세요.";
        return new LeaveSaved(warning);
    }

    @GetMapping("/employees")
    public AdminEmployees getEmployees() {
        return new AdminEmployees(rosterService.getEmployeeViews(), getWorkGroups(), rosterService.getRosterChangeEffectiveDate());
    }

    @PostMapping("/employees")
    @ResponseStatus(HttpStatus.CREATED)
    public RosterChange registerEmployee(@Valid @RequestBody EmployeeRegistration request) {
        rosterService.registerEmployee(request.name(), request.password(), request.workGroupCode());
        return new RosterChange(rosterService.getRosterChangeEffectiveDate());
    }

    @GetMapping("/employees/{id}")
    public AdminEmployee getEmployee(@PathVariable Long id) {
        RosterService.EmployeeView employee = rosterService.getEmployeeView(id);
        return new AdminEmployee(
                getWorkGroups(),
                rosterService.getRosterChangeEffectiveDate(),
                employee.excludedByAdmin() ? List.of() : activityManagementService.getWorkGroupChangeImpacts(id)
        );
    }

    @PutMapping("/employees/{id}/work-group")
    public WorkGroupChanged changeWorkGroup(@PathVariable Long id, @Valid @RequestBody WorkGroupChange request) {
        return new WorkGroupChanged(rosterService.changeWorkGroup(id, request.workGroupCode()));
    }

    @PutMapping("/employees/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@PathVariable Long id, @Valid @RequestBody PasswordReset request) {
        rosterService.resetPassword(id, request.password());
    }

    @PostMapping("/employees/{id}/trainings")
    public TrainingSaved saveTrainingDays(@PathVariable Long id, @RequestBody TrainingPeriod request) {
        return new TrainingSaved(leaveRequestService.saveTrainingDays(id, request.startDate(), request.endDate()));
    }

    @PostMapping("/employees/{id}/retirement")
    public RosterChange retireEmployee(@PathVariable Long id) {
        rosterService.retireEmployee(id);
        return new RosterChange(rosterService.getRosterChangeEffectiveDate());
    }

    @GetMapping("/holidays")
    public HolidayMonth getHolidays(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        HolidayCalendarService.Month month = holidayCalendarService.getHolidayCalendar(date == null ? workTime.getToday() : date);
        return new HolidayMonth(
                month.date(),
                month.today(),
                month.month(),
                month.cells().stream()
                        .map(cell -> new HolidayDay(cell.date(), cell.inMonth(), cell.selected(), cell.today(), cell.weekend(), cell.registered(), cell.reason()))
                        .toList(),
                month.holidays().stream().map(holiday -> new HolidayEntry(holiday.getDate(), holiday.getName())).toList(),
                month.holidayName(),
                month.holidayEditable(),
                month.previousMonth(),
                month.nextMonth()
        );
    }

    @PutMapping("/holidays/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveHoliday(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date, @RequestBody HolidayName request) {
        holidayService.addHoliday(date, request.name());
    }

    @DeleteMapping("/holidays/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeHoliday(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        holidayService.removeHoliday(date);
    }

    @GetMapping("/activities")
    public List<ActivityManagementService.Card> getActivities() {
        return activityManagementService.getCards();
    }

    @GetMapping("/activities/{code}")
    public ActivityManagementService.Detail getActivity(@PathVariable String code) {
        return activityManagementService.getDetails(code);
    }

    @PutMapping("/activities/{code}/members/{employeeId}")
    public ActivityManagementService.Detail addMember(@PathVariable String code, @PathVariable Long employeeId) {
        activityRegistrationService.addRegistration(code, employeeId);
        return activityManagementService.getDetails(code);
    }

    @DeleteMapping("/activities/{code}/members/{employeeId}")
    public ActivityManagementService.Detail removeMember(@PathVariable String code, @PathVariable Long employeeId) {
        activityRegistrationService.deleteRegistration(code, employeeId);
        return activityManagementService.getDetails(code);
    }

    private List<WorkGroupOption> getWorkGroups() {
        return Arrays.stream(WorkGroupType.values()).map(group -> new WorkGroupOption(group.name(), group.getLabel())).toList();
    }

    // Without a chosen employee, the first one working on the date is shown.
    private @Nullable RosterService.EmployeeView findSelectedEmployee(List<RosterService.EmployeeView> staff, @Nullable Long employeeId, LocalDate date) {
        if (employeeId != null) {
            return staff.stream()
                    .filter(employee -> employee.id().equals(employeeId))
                    .findFirst()
                    .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT, "직원을 선택하세요."));
        }
        return staff.stream()
                .filter(employee -> !date.isBefore(employee.activeFrom()) && date.isBefore(employee.inactiveFrom()))
                .findFirst()
                .orElse(staff.isEmpty() ? null : staff.getFirst());
    }

    public record StaffOption(Long id, String name, boolean excludedByAdmin) {}

    public record LeaveDay(
            LocalDate date,
            boolean inMonth,
            boolean today,
            boolean selected,
            boolean off,
            @Nullable String holiday,
            @Nullable Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd
    ) {}

    public record AdminLeave(
            List<StaffOption> employees,
            @Nullable Long selectedEmployeeId,
            LocalDate date,
            YearMonth month,
            List<LeaveDay> days,
            @Nullable Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd,
            boolean businessDay,
            boolean editable,
            LocalTime cutoff,
            LocalDate previousMonth,
            LocalDate nextMonth
    ) {}

    public record AttendanceChange(
            @NotNull Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd
    ) {}

    public record LeaveSaved(@Nullable String warning) {}

    public record WorkGroupOption(String code, String label) {}

    public record AdminEmployees(List<RosterService.EmployeeView> employees, List<WorkGroupOption> workGroups, LocalDate effectiveDate) {}

    public record EmployeeRegistration(@NotBlank String name, @NotBlank String password, @NotBlank String workGroupCode) {}

    public record RosterChange(LocalDate effectiveDate) {}

    public record AdminEmployee(
            List<WorkGroupOption> workGroups,
            LocalDate effectiveDate,
            List<ActivityManagementService.WorkGroupChangeImpact> workGroupChangeImpacts
    ) {}

    public record PasswordReset(@NotBlank String password) {}

    public record WorkGroupChange(@NotBlank String workGroupCode) {}

    public record WorkGroupChanged(List<String> removedActivityNames) {}

    public record TrainingPeriod(@Nullable LocalDate startDate, @Nullable LocalDate endDate) {}

    public record TrainingSaved(int savedDays) {}

    public record HolidayDay(
            LocalDate date,
            boolean inMonth,
            boolean selected,
            boolean today,
            boolean weekend,
            boolean registered,
            @Nullable String reason
    ) {}

    public record HolidayEntry(LocalDate date, String name) {}

    public record HolidayMonth(
            LocalDate date,
            LocalDate today,
            YearMonth month,
            List<HolidayDay> days,
            List<HolidayEntry> holidays,
            @Nullable String holidayName,
            boolean holidayEditable,
            LocalDate previousMonth,
            LocalDate nextMonth
    ) {}

    public record HolidayName(@Nullable String name) {}
}
