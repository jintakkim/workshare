package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.calendar.WorkPeriod;

import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

// An empty set means the employee was taken off the sharing shop that day.
public record SharingShopShiftsChanged(LocalDate workDate, Map<Long, Set<WorkPeriod>> periodsByEmployeeId) {}
