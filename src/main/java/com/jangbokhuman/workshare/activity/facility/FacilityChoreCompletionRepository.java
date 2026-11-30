package com.jangbokhuman.workshare.activity.facility;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface FacilityChoreCompletionRepository extends JpaRepository<FacilityChoreCompletion, Long> {
    boolean existsByWorkDateAndChore(LocalDate workDate, FacilityChore chore);

    List<FacilityChoreCompletion> findByWorkDate(LocalDate workDate);

    List<FacilityChoreCompletion> findByWorkDateBetweenOrderByWorkDateDescCompletedAtDesc(LocalDate start, LocalDate end);
}
