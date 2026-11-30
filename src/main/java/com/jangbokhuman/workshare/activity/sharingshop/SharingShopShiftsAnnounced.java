package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.calendar.WorkPeriod;

import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

public record SharingShopShiftsAnnounced(LocalDate workDate, Map<Long, Set<WorkPeriod>> periodsByEmployeeId) {}
