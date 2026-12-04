package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.activity.AssignmentGuard;
import com.jangbokhuman.workshare.activity.RosterReader;
import com.jangbokhuman.workshare.activity.TaskAllocation;
import com.jangbokhuman.workshare.activity.TaskAssignment;
import com.jangbokhuman.workshare.activity.TaskAssignmentRepository;
import com.jangbokhuman.workshare.activity.WorkTask;
import com.jangbokhuman.workshare.activity.WorkTaskRepository;
import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.config.WorkSettings;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

// An administrator changes who works today's morning and afternoon shifts after the draw is public.
@Service
@RequiredArgsConstructor
@Transactional
public class SharingShopShiftChangeService {
    private static final List<WorkPeriod> SHIFTS = List.of(WorkPeriod.MORNING, WorkPeriod.EVENING);

    private final WorkTaskRepository workTaskRepository;
    private final TaskAssignmentRepository taskAssignmentRepository;
    private final SharingShopTaskReader sharingShopTaskReader;
    private final RosterReader rosterReader;
    private final SharingShopStaffing sharingShopStaffing;
    private final PreferenceShiftAllocationPolicy preferenceShiftAllocationPolicy;
    private final AssignmentGuard assignmentGuard;
    private final WorkTime workTime;
    private final WorkSettings workSettings;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Transactional(readOnly = true)
    public ShiftEditor getEditor(LocalDate date) {
        List<SharingShopTaskReader.TaskView> tasks = sharingShopTaskReader.getTasks(date);
        Map<Long, Set<WorkPeriod>> current = getPeriodsByEmployeeId(tasks);
        RosterReader.DayRoster roster = rosterReader.getRosterOn(Activity.SHARING_SHOP, date);
        Map<Long, ShiftCandidate> candidates = new LinkedHashMap<>();
        for (Worker worker : roster.workers()) {
            if (!worker.attendance().isAbsent() || current.containsKey(worker.id())) {
                candidates.put(worker.id(), new ShiftCandidate(
                        worker.id(),
                        worker.name(),
                        worker.attendance().attendance() == Attendance.WORK ? null : worker.attendance().getLabel(),
                        worker.canWork(WorkPeriod.MORNING),
                        worker.canWork(WorkPeriod.EVENING)
                ));
            }
        }
        for (RosterReader.ExcludedWorker excluded : roster.excluded()) {
            if (current.containsKey(excluded.worker().id())) {
                candidates.put(excluded.worker().id(), new ShiftCandidate(excluded.worker().id(), excluded.worker().name(), excluded.reason(), false, false));
            }
        }
        tasks.stream()
                .flatMap(task -> task.assignees().stream())
                .filter(assignee -> !candidates.containsKey(assignee.employeeId()))
                .forEach(assignee -> candidates.put(
                        assignee.employeeId(),
                        new ShiftCandidate(assignee.employeeId(), assignee.name(), "나눔가게에서 빠짐", false, false)
                ));
        Optional<String> blockReason = findBlockReason(date, tasks);
        return new ShiftEditor(
                date,
                blockReason.isEmpty(),
                blockReason.orElse(null),
                getEmployeeIds(current, WorkPeriod.MORNING),
                getEmployeeIds(current, WorkPeriod.EVENING),
                List.copyOf(candidates.values())
        );
    }

    public void changeShifts(LocalDate date, List<Long> morningIds, List<Long> eveningIds) {
        Map<WorkPeriod, List<Long>> requested = Map.of(WorkPeriod.MORNING, morningIds, WorkPeriod.EVENING, eveningIds);
        for (List<Long> ids : requested.values()) {
            if (new HashSet<>(ids).size() != ids.size()) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "한 시간대에 같은 직원을 두 번 넣을 수 없어요.");
            }
        }
        Map<String, WorkTask> tasks = workTaskRepository.findByWorkDateAndActivityCodeForUpdate(date, Activity.SHARING_SHOP).stream()
                .collect(Collectors.toMap(WorkTask::getCode, Function.identity()));
        List<SharingShopTaskReader.TaskView> currentTasks = sharingShopTaskReader.getTasks(date);
        Optional<String> blockReason = findBlockReason(date, currentTasks);
        if (blockReason.isPresent()) {
            throw new BusinessException(ErrorCode.NOT_ALLOWED, blockReason.get());
        }
        Map<Long, Set<WorkPeriod>> before = getPeriodsByEmployeeId(currentTasks);
        RosterReader.DayRoster roster = rosterReader.getRosterOn(Activity.SHARING_SHOP, date);
        Map<Long, Worker> workers = roster.workers().stream().collect(Collectors.toMap(Worker::id, Function.identity()));
        Map<Long, RosterReader.ExcludedWorker> excluded = roster.excluded().stream()
                .collect(Collectors.toMap(excludedWorker -> excludedWorker.worker().id(), Function.identity(), (first, second) -> first));
        Map<WorkPeriod, List<Worker>> selected = new HashMap<>();
        for (WorkPeriod period : SHIFTS) {
            selected.put(period, requested.get(period).stream()
                    .map(id -> getAvailableWorker(id, period, workers, excluded))
                    .toList());
        }
        Map<Long, Set<WorkPeriod>> after = new HashMap<>();
        selected.forEach((period, periodWorkers) -> periodWorkers.forEach(worker ->
                after.computeIfAbsent(worker.id(), id -> EnumSet.noneOf(WorkPeriod.class)).add(period)));
        if (after.equals(before)) {
            return;
        }
        SharingShopStaffing.Roster staffing = sharingShopStaffing.getRoster(date, roster.workers());
        ShiftAllocation allocation = preferenceShiftAllocationPolicy.createChosenAllocation(
                staffing.workers(),
                staffing.quota(),
                staffing.facilityCoverage(),
                Set.copyOf(morningIds),
                Set.copyOf(eveningIds)
        );
        taskAssignmentRepository.deleteAllInBatch(taskAssignmentRepository.findByTaskIdInOrderByNameAscEmployeeIdAsc(
                tasks.values().stream().map(WorkTask::getId).toList()
        ));
        for (WorkPeriod period : SHIFTS) {
            assignmentGuard.validate(Activity.SHARING_SHOP, date, period, selected.get(period));
            WorkTask task = tasks.get(period.name());
            List<TaskAssignment> assignments = task.changeAssignees(new TaskAllocation(selected.get(period), allocation.getWarnings(period)));
            workTaskRepository.save(task);
            taskAssignmentRepository.saveAll(assignments);
        }
        applicationEventPublisher.publishEvent(new SharingShopShiftsChanged(date, getChanges(before, after)));
    }

    private Optional<String> findBlockReason(LocalDate date, List<SharingShopTaskReader.TaskView> tasks) {
        if (!date.equals(workTime.getToday())) {
            return Optional.of("오늘 배정만 바꿀 수 있어요.");
        }
        boolean released = !workTime.getNow().toLocalTime().isBefore(workSettings.allocationResultTime());
        boolean assigned = tasks.stream()
                .filter(task -> SHIFTS.contains(task.period()))
                .count() == SHIFTS.size();
        if (!released || !assigned) {
            return Optional.of("배정 결과가 공개된 뒤에 바꿀 수 있어요.");
        }
        return Optional.empty();
    }

    private Worker getAvailableWorker(
            Long id,
            WorkPeriod period,
            Map<Long, Worker> workers,
            Map<Long, RosterReader.ExcludedWorker> excluded
    ) {
        Worker worker = workers.get(id);
        if (worker == null && excluded.containsKey(id)) {
            RosterReader.ExcludedWorker excludedWorker = excluded.get(id);
            throw new BusinessException(
                    ErrorCode.NOT_ALLOWED,
                    excludedWorker.worker().name() + " 님은 오늘 " + excludedWorker.reason() + " 때문에 넣을 수 없어요."
            );
        }
        if (worker == null) {
            throw new BusinessException(ErrorCode.NOT_ALLOWED, "오늘 나눔가게에 넣을 수 없는 직원이에요.");
        }
        if (!worker.canWork(period)) {
            throw new BusinessException(
                    ErrorCode.NOT_ALLOWED,
                    worker.name() + " 님은 오늘 " + period.getLabel() + "에 근무하지 않아요(" + worker.attendance().getLabel() + ")."
            );
        }
        return worker;
    }

    private static Map<Long, Set<WorkPeriod>> getPeriodsByEmployeeId(List<SharingShopTaskReader.TaskView> tasks) {
        Map<Long, Set<WorkPeriod>> periodsByEmployeeId = new HashMap<>();
        for (SharingShopTaskReader.TaskView task : tasks) {
            if (!SHIFTS.contains(task.period())) {
                continue;
            }
            for (SharingShopTaskReader.AssigneeView assignee : task.assignees()) {
                periodsByEmployeeId.computeIfAbsent(assignee.employeeId(), id -> EnumSet.noneOf(WorkPeriod.class)).add(task.period());
            }
        }
        return periodsByEmployeeId;
    }

    private static List<Long> getEmployeeIds(Map<Long, Set<WorkPeriod>> periodsByEmployeeId, WorkPeriod period) {
        return periodsByEmployeeId.entrySet().stream()
                .filter(entry -> entry.getValue().contains(period))
                .map(Map.Entry::getKey)
                .sorted()
                .toList();
    }

    private static Map<Long, Set<WorkPeriod>> getChanges(Map<Long, Set<WorkPeriod>> before, Map<Long, Set<WorkPeriod>> after) {
        Set<Long> employeeIds = new HashSet<>(before.keySet());
        employeeIds.addAll(after.keySet());
        Map<Long, Set<WorkPeriod>> changes = new HashMap<>();
        for (Long employeeId : employeeIds) {
            Set<WorkPeriod> periods = after.getOrDefault(employeeId, Set.of());
            if (!periods.equals(before.getOrDefault(employeeId, Set.of()))) {
                changes.put(employeeId, Set.copyOf(periods));
            }
        }
        return changes;
    }

    public record ShiftCandidate(
            Long id,
            String name,
            @Nullable String note,
            boolean morningAvailable,
            boolean eveningAvailable
    ) {}

    public record ShiftEditor(
            LocalDate date,
            boolean editable,
            @Nullable String blockReason,
            List<Long> morning,
            List<Long> evening,
            List<ShiftCandidate> candidates
    ) {}
}
