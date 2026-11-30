package com.jangbokhuman.workshare.activity.facility;

import com.jangbokhuman.workshare.calendar.WorkPeriod;

import java.time.LocalDate;
import java.util.Set;

// Other areas report staff who are busy elsewhere during a period, such as on cafeteria support.
public interface FacilityChoreAwayReader {
    Set<Long> findAwayEmployeeIds(LocalDate date, WorkPeriod period);
}
