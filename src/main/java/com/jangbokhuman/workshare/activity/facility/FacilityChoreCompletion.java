package com.jangbokhuman.workshare.activity.facility;

import jakarta.persistence.*;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;

// The name is kept as it was when pressed so the history stays readable after someone leaves.
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Getter
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"work_date", "chore"}))
public class FacilityChoreCompletion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate workDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private FacilityChore chore;

    @Column(nullable = false)
    private Long employeeId;

    @Column(nullable = false, length = 30)
    private String employeeName;

    @Column(nullable = false)
    private Instant completedAt;

    public FacilityChoreCompletion(LocalDate workDate, FacilityChore chore, Long employeeId, String employeeName, Instant now) {
        this.workDate = workDate;
        this.chore = chore;
        this.employeeId = employeeId;
        this.employeeName = employeeName;
        this.completedAt = now;
    }
}
