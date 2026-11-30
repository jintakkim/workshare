package com.jangbokhuman.workshare.activity.cafeteria;

import com.jangbokhuman.workshare.activity.facility.FacilityChoreAwayReader;
import com.jangbokhuman.workshare.calendar.WorkPeriod;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CafeteriaSupportFacilityAwayReader implements FacilityChoreAwayReader {
    private final CafeteriaSupportAssignmentRepository cafeteriaSupportAssignmentRepository;

    // Cafeteria support is morning work, so it only takes staff away from morning chores.
    @Override
    public Set<Long> findAwayEmployeeIds(LocalDate date, WorkPeriod period) {
        if (period != WorkPeriod.MORNING) {
            return Set.of();
        }
        return cafeteriaSupportAssignmentRepository.findByWorkDate(date).stream()
                .map(CafeteriaSupportAssignment::getEmployeeId)
                .collect(Collectors.toSet());
    }
}
