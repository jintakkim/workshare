package com.jangbokhuman.workshare.activity.cafeteria;

import java.time.LocalDate;
import java.util.Set;

public record CafeteriaSupportDayStarted(LocalDate workDate, Set<Long> employeeIds) {}
