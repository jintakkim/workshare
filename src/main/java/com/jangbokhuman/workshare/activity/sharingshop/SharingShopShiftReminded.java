package com.jangbokhuman.workshare.activity.sharingshop;

import com.jangbokhuman.workshare.calendar.WorkPeriod;

import java.time.LocalDate;
import java.util.List;

public record SharingShopShiftReminded(LocalDate workDate, WorkPeriod period, List<Long> employeeIds) {}
