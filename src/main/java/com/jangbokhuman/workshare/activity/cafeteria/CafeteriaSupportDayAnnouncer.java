package com.jangbokhuman.workshare.activity.cafeteria;

import com.jangbokhuman.workshare.calendar.BusinessCalendar;
import com.jangbokhuman.workshare.calendar.WorkTime;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class CafeteriaSupportDayAnnouncer {
    private final CafeteriaSupportAssignmentRepository cafeteriaSupportAssignmentRepository;
    private final BusinessCalendar businessCalendar;
    private final WorkTime workTime;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Transactional(readOnly = true)
    public void announceToday() {
        LocalDate today = workTime.getToday();
        if (!businessCalendar.isWorkingDay(today)) {
            return;
        }
        Set<Long> employeeIds = cafeteriaSupportAssignmentRepository.findByWorkDate(today).stream()
                .map(CafeteriaSupportAssignment::getEmployeeId)
                .collect(Collectors.toSet());
        if (!employeeIds.isEmpty()) {
            applicationEventPublisher.publishEvent(new CafeteriaSupportDayStarted(today, employeeIds));
        }
    }
}
