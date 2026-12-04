package com.jangbokhuman.workshare.calendar;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.time.LocalTime;

// Sharing shop shifts take a few minutes from their start time, so a shift is known by when it starts.
@Getter
@RequiredArgsConstructor
public enum WorkPeriod {
    MORNING("오전", LocalTime.of(9, 0)),
    EVENING("오후", LocalTime.of(16, 0)),
    UNSPECIFIED("기존 업무 · 시간대 미기록", null);

    private final String label;
    private final LocalTime startTime;

    public String getStartLabel() {
        return startTime == null ? "시간대 미기록" : startTime.toString();
    }
}
