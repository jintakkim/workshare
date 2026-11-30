package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.config.WorkSettings;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

// The server's clock and daily deadlines, so screens count from the same "today" as the allocation does.
@RestController
@RequiredArgsConstructor
public class TodayApiController {
    private final WorkTime workTime;
    private final WorkSettings workSettings;

    @GetMapping("/api/today")
    public TodayResponse getToday() {
        return new TodayResponse(
                workTime.getToday(),
                workTime.getInstant(),
                workSettings.leaveCutoff(),
                workSettings.cafeteriaSupportCutoff(),
                workSettings.allocationResultTime()
        );
    }

    public record TodayResponse(
            LocalDate date,
            Instant serverNow,
            LocalTime leaveCutoff,
            LocalTime cafeteriaSupportCutoff,
            LocalTime allocationResultTime
    ) {}
}
