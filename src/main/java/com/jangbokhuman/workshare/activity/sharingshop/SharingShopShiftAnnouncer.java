package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.calendar.BusinessCalendar;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.calendar.WorkTime;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class SharingShopShiftAnnouncer {
    private final SharingShopTaskReader sharingShopTaskReader;
    private final BusinessCalendar businessCalendar;
    private final WorkTime workTime;
    private final ApplicationEventPublisher
            applicationEventPublisher;

    public void announceToday() {
        LocalDate today = workTime.getToday();
        Map<Long, Set<WorkPeriod>> periodsByEmployeeId = getPeriodsByEmployeeId(today);
        if (!periodsByEmployeeId.isEmpty()) {
            applicationEventPublisher.publishEvent(new SharingShopShiftsAnnounced(today, periodsByEmployeeId));
        }
    }

    public void remindMorningStart() {
        remindToday(WorkPeriod.MORNING);
    }

    public void remindEveningStart() {
        remindToday(WorkPeriod.EVENING);
    }

    private void remindToday(WorkPeriod period) {
        LocalDate today = workTime.getToday();
        List<Long> employeeIds = getPeriodsByEmployeeId(today).entrySet().stream()
                .filter(entry -> entry.getValue().contains(period))
                .map(Map.Entry::getKey)
                .toList();
        if (!employeeIds.isEmpty()) {
            applicationEventPublisher.publishEvent(new SharingShopShiftReminded(today, period, employeeIds));
        }
    }

    private Map<Long, Set<WorkPeriod>> getPeriodsByEmployeeId(LocalDate date) {
        Map<Long, Set<WorkPeriod>> periodsByEmployeeId = new HashMap<>();
        if (!businessCalendar.isWorkingDay(date)) {
            return periodsByEmployeeId;
        }
        for (SharingShopTaskReader.TaskView task : sharingShopTaskReader.getTasks(date)) {
            if (task.period() == WorkPeriod.UNSPECIFIED) {
                continue;
            }
            for (SharingShopTaskReader.AssigneeView assignee : task.assignees()) {
                periodsByEmployeeId.computeIfAbsent(assignee.employeeId(), id -> EnumSet.noneOf(WorkPeriod.class)).add(task.period());
            }
        }
        return periodsByEmployeeId;
    }
}
