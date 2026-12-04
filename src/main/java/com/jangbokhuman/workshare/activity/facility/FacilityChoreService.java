package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.attendance.DayAttendance;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.attendance.LeaveRequest;
import com.jangbokhuman.workshare.attendance.LeaveRequestRepository;
import com.jangbokhuman.workshare.calendar.BusinessCalendar;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeeRepository;
import com.jangbokhuman.workshare.employee.WorkGroupType;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FacilityChoreService {
    private static final int HISTORY_DAYS = 30;
    private static final LocalTime LAST_REMINDER_TIME = LocalTime.of(18, 0);
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

    private final FacilityChoreCompletionRepository facilityChoreCompletionRepository;
    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final BusinessCalendar businessCalendar;
    private final WorkTime workTime;
    private final ApplicationEventPublisher applicationEventPublisher;
    private final List<FacilityChoreAwayReader> facilityChoreAwayReaders;

    @Transactional(readOnly = true)
    public Board getBoard(Long viewerId) {
        LocalDate today = workTime.getToday();
        boolean workingDay = businessCalendar.isWorkingDay(today);
        LocalTime now = workTime.getNow().toLocalTime();
        Map<FacilityChore, FacilityChoreCompletion> completions = getCompletions(today);
        List<ChoreView> chores = Arrays.stream(FacilityChore.values())
                .map(chore -> {
                    FacilityChoreCompletion completion = completions.get(chore);
                    boolean overdue = workingDay && completion == null && !now.isBefore(chore.getFirstReminderTime());
                    boolean onDuty = workingDay
                            && completion == null
                            && viewerId != null
                            && findOnDutyStaffIds(today, chore).contains(viewerId);
                    return new ChoreView(
                            chore.name(),
                            chore.getLabel(),
                            chore.getDueTime(),
                            getCompletedBy(completion),
                            getCompletedTime(completion),
                            chore.getOpenTime(),
                            overdue,
                            onDuty,
                            onDuty && !now.isBefore(chore.getOpenTime())
                    );
                })
                .toList();
        return new Board(today, workingDay, chores, getHistory(today));
    }

    @Transactional
    public void complete(Long employeeId, FacilityChore chore) {
        LocalDate today = workTime.getToday();
        if (!businessCalendar.isWorkingDay(today)) {
            throw new BusinessException(ErrorCode.NOT_ALLOWED, "오늘은 쉬는 날이라 기계실 업무가 없어요.");
        }
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "직원 계정을 확인하세요."));
        if (!findOnDutyStaffIds(today, chore).contains(employeeId)) {
            throw new BusinessException(ErrorCode.NOT_ALLOWED, "오늘 기계실에 있는 기계실 직원만 완료할 수 있어요.");
        }
        if (workTime.getNow().toLocalTime().isBefore(chore.getOpenTime())) {
            throw new BusinessException(ErrorCode.NOT_ALLOWED, chore.getLabel() + "는 " + TIME_FORMAT.format(chore.getOpenTime())
                    + "부터 완료할 수 있어요.");
        }
        Optional<FacilityChoreCompletion> done = Optional.ofNullable(getCompletions(today).get(chore));
        if (done.isPresent()) {
            throw new BusinessException(ErrorCode.DUPLICATE, done.get().getEmployeeName() + " 님이 "
                    + formatTime(done.get()) + "에 이미 완료했어요.");
        }
        facilityChoreCompletionRepository.save(new FacilityChoreCompletion(today, chore, employeeId, employee.getName(), workTime.getInstant()));
    }

    // Reminders run every five minutes from five minutes after the due time until someone presses done.
    @Transactional(readOnly = true)
    public void remindOverdueChores() {
        LocalDateTime now = workTime.getNow();
        LocalDate today = now.toLocalDate();
        if (!businessCalendar.isWorkingDay(today) || !now.toLocalTime().isBefore(LAST_REMINDER_TIME)) {
            return;
        }
        for (FacilityChore chore : FacilityChore.values()) {
            if (now.toLocalTime().isBefore(chore.getFirstReminderTime())
                    || facilityChoreCompletionRepository.existsByWorkDateAndChore(today, chore)) {
                continue;
            }
            Set<Long> staffIds = findOnDutyStaffIds(today, chore);
            if (!staffIds.isEmpty()) {
                applicationEventPublisher.publishEvent(new FacilityChoreOverdue(today, chore, staffIds));
            }
        }
    }

    // Facility staff in service that day who are neither on leave nor busy elsewhere, like cafeteria support, when the chore is due.
    private Set<Long> findOnDutyStaffIds(LocalDate date, FacilityChore chore) {
        Map<Long, DayAttendance> attendances = leaveRequestRepository.findByWorkDate(date).stream()
                .collect(Collectors.toMap(LeaveRequest::getEmployeeId, LeaveRequest::getDayAttendance));
        Set<Long> awayIds = facilityChoreAwayReaders.stream()
                .flatMap(reader -> reader.findAwayEmployeeIds(date, chore.getPeriod()).stream())
                .collect(Collectors.toSet());
        return employeeRepository.findByWorkGroup(WorkGroupType.FACILITY_SUPPORT).stream()
                .filter(employee -> employee.isActiveOn(date))
                .filter(employee -> !attendances.getOrDefault(employee.getId(), DayAttendance.WORK).isAwayAt(chore.getDueTime()))
                .filter(employee -> !awayIds.contains(employee.getId()))
                .map(Employee::getId)
                .collect(Collectors.toSet());
    }

    private Map<FacilityChore, FacilityChoreCompletion> getCompletions(LocalDate date) {
        return facilityChoreCompletionRepository.findByWorkDate(date).stream()
                .collect(Collectors.toMap(FacilityChoreCompletion::getChore, completion -> completion));
    }

    private List<HistoryDay> getHistory(LocalDate today) {
        Map<LocalDate, Map<FacilityChore, FacilityChoreCompletion>> byDate = facilityChoreCompletionRepository
                .findByWorkDateBetweenOrderByWorkDateDescCompletedAtDesc(today.minusDays(HISTORY_DAYS), today.minusDays(1)).stream()
                .collect(Collectors.groupingBy(
                        FacilityChoreCompletion::getWorkDate,
                        TreeMap::new,
                        Collectors.toMap(FacilityChoreCompletion::getChore, completion -> completion)
                ));
        return byDate.entrySet().stream()
                .sorted(Map.Entry.<LocalDate, Map<FacilityChore, FacilityChoreCompletion>>comparingByKey().reversed())
                .map(entry -> new HistoryDay(entry.getKey(), Arrays.stream(FacilityChore.values())
                        .map(chore -> new HistoryEntry(
                                chore.getLabel(),
                                getCompletedBy(entry.getValue().get(chore)),
                                getCompletedTime(entry.getValue().get(chore))
                        ))
                        .toList()))
                .toList();
    }

    private @Nullable String getCompletedBy(@Nullable FacilityChoreCompletion completion) {
        return completion == null ? null : completion.getEmployeeName();
    }

    private @Nullable String getCompletedTime(@Nullable FacilityChoreCompletion completion) {
        return completion == null ? null : formatTime(completion);
    }

    private String formatTime(FacilityChoreCompletion completion) {
        return TIME_FORMAT.format(completion.getCompletedAt().atZone(workTime.getZone()));
    }

    public record Board(LocalDate date, boolean workingDay, List<ChoreView> chores, List<HistoryDay> history) {}

    public record ChoreView(
            String code,
            String label,
            LocalTime dueTime,
            @Nullable String completedBy,
            @Nullable String completedTime,
            LocalTime openTime,
            boolean overdue,
            boolean onDuty,
            boolean completable
    ) {}

    public record HistoryDay(LocalDate date, List<HistoryEntry> entries) {}

    public record HistoryEntry(String label, @Nullable String completedBy, @Nullable String completedTime) {}
}
