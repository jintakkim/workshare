package com.jangbokhuman.workshare.activity.facility;

import java.time.LocalDate;
import java.util.Set;

public record FacilityChoreOverdue(LocalDate workDate, FacilityChore chore, Set<Long> employeeIds) {}
