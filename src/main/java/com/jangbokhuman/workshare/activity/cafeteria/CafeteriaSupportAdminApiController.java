package com.jangbokhuman.workshare.activity.cafeteria;

import com.jangbokhuman.workshare.calendar.WorkTime;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;

// The monthly support roster. Saving sends only the days the administrator changed, all in one transaction.
@RestController
@RequestMapping("/api/admin/cafeteria-support")
@RequiredArgsConstructor
public class CafeteriaSupportAdminApiController {
    private final CafeteriaSupportQueryService cafeteriaSupportQueryService;
    private final CafeteriaSupportScheduleService cafeteriaSupportScheduleService;
    private final WorkTime workTime;

    @GetMapping
    public SupportRoster getRoster(@RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        return toRoster(cafeteriaSupportQueryService.getMonth(month == null ? YearMonth.from(workTime.getToday()) : month));
    }

    @PutMapping("/{month}")
    public SupportRoster saveRoster(
            @PathVariable @DateTimeFormat(pattern = "uuuu-MM") YearMonth month,
            @Valid @RequestBody RosterChanges request
    ) {
        LinkedHashMap<LocalDate, List<Long>> changes = new LinkedHashMap<>();
        request.days().forEach(day -> changes.put(day.date(), day.employeeIds()));
        cafeteriaSupportScheduleService.saveMonth(month, changes);
        return toRoster(cafeteriaSupportQueryService.getMonth(month));
    }

    @PutMapping("/requirement")
    public SupportRoster changeRequiredWorkers(@Valid @RequestBody Requirement request, @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        cafeteriaSupportScheduleService.changeRequiredWorkers(request.requiredWorkers());
        return getRoster(month);
    }

    private SupportRoster toRoster(CafeteriaSupportQueryService.Month month) {
        return new SupportRoster(
                month.month(),
                workTime.getToday(),
                month.days().stream()
                        .map(day -> new SupportRosterDay(
                                day.date(),
                                day.working(),
                                day.editable(),
                                day.required(),
                                day.selected(),
                                day.people().stream().map(person -> new SupportCandidate(person.id(), person.name())).toList(),
                                day.onLeaveNames()
                        ))
                        .toList(),
                month.cutoff(),
                month.effectiveDate(),
                month.required()
        );
    }

    public record SupportCandidate(Long id, String name) {}

    public record SupportRosterDay(
            LocalDate date,
            boolean working,
            boolean editable,
            int required,
            List<Long> selected,
            List<SupportCandidate> candidates,
            List<String> onLeaveNames
    ) {}

    public record SupportRoster(
            YearMonth month,
            LocalDate today,
            List<SupportRosterDay> days,
            LocalTime cutoff,
            LocalDate effectiveDate,
            int required
    ) {}

    public record DayChange(@NotNull LocalDate date, @NotNull List<Long> employeeIds) {}

    public record RosterChanges(@NotNull List<@Valid DayChange> days) {}

    public record Requirement(@Min(0) int requiredWorkers) {}
}
