package com.jangbokhuman.workshare.activity.cafeteria;

import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.config.AuthenticatedUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

// Every change to an exchange answers with the whole exchange screen, so the app shows the new state in one step.
@RestController
@RequestMapping("/cafeteria-support")
@RequiredArgsConstructor
public class CafeteriaSupportApiController {
    private final CafeteriaSupportQueryService cafeteriaSupportQueryService;
    private final CafeteriaSupportExchangeService cafeteriaSupportExchangeService;
    private final WorkTime workTime;

    @GetMapping("/schedule")
    public SupportSchedule getSchedule(@RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        YearMonth selectedMonth = month == null ? YearMonth.from(workTime.getToday()) : month;
        return new SupportSchedule(
                selectedMonth,
                workTime.getToday(),
                cafeteriaSupportQueryService.getScheduleWeeks(selectedMonth),
                cafeteriaSupportQueryService.getHolidays(selectedMonth)
        );
    }

    @GetMapping("/exchange")
    public CafeteriaSupportExchangeService.ExchangePage getExchange(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long sourceId
    ) {
        return cafeteriaSupportExchangeService.getExchangePage(user.getEmployeeId(), sourceId);
    }

    @PostMapping("/exchange-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public CafeteriaSupportExchangeService.ExchangePage requestExchange(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody ExchangeRequest request
    ) {
        cafeteriaSupportExchangeService.request(user.getEmployeeId(), request.sourceId(), request.targetId());
        return cafeteriaSupportExchangeService.getExchangePage(user.getEmployeeId(), null);
    }

    @PostMapping("/exchange-requests/{id}/acceptance")
    public CafeteriaSupportExchangeService.ExchangePage acceptExchange(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        cafeteriaSupportExchangeService.accept(user.getEmployeeId(), id);
        return cafeteriaSupportExchangeService.getExchangePage(user.getEmployeeId(), null);
    }

    @DeleteMapping("/exchange-requests/{id}")
    public CafeteriaSupportExchangeService.ExchangePage dismissExchange(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        cafeteriaSupportExchangeService.dismiss(user.getEmployeeId(), id);
        return cafeteriaSupportExchangeService.getExchangePage(user.getEmployeeId(), null);
    }

    public record ExchangeRequest(@NotNull Long sourceId, @NotNull Long targetId) {}

    public record SupportSchedule(
            YearMonth month,
            LocalDate today,
            List<CafeteriaSupportQueryService.ScheduleWeek> weeks,
            List<CafeteriaSupportQueryService.SupportHoliday> holidays
    ) {}
}
