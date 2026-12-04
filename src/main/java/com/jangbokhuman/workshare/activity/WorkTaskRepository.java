package com.jangbokhuman.workshare.activity;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface WorkTaskRepository extends JpaRepository<WorkTask, Long> {
    List<WorkTask> findByWorkDateAndActivityCodeOrderByCreatedAtAscCodeAsc(LocalDate workDate, Activity activityCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT task
            FROM WorkTask task
            WHERE task.workDate = :workDate
            AND task.activityCode = :activityCode
            ORDER BY task.id
            """)
    List<WorkTask> findByWorkDateAndActivityCodeForUpdate(LocalDate workDate, Activity activityCode);

    long countByWorkDateAndActivityCodeAndCodeIn(LocalDate workDate, Activity activityCode, Collection<String> codes);

    boolean existsByWorkDate(LocalDate workDate);
}
