package com.jangbokhuman.workshare.notification;

import jakarta.persistence.*;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

// One browser or installed app of an employee; a phone and a PC are two subscriptions.
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Getter
public class PushSubscription {
    static final int MAX_ENDPOINT_LENGTH = 700;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long employeeId;

    @Column(nullable = false, unique = true, length = MAX_ENDPOINT_LENGTH)
    private String endpoint;

    @Column(nullable = false, length = 120)
    private String p256dh;

    @Column(nullable = false, length = 60)
    private String auth;

    @Column(nullable = false)
    private Instant createdAt;

    public PushSubscription(Long employeeId, String endpoint, String p256dh, String auth, Instant now) {
        this.employeeId = employeeId;
        this.endpoint = endpoint;
        this.p256dh = p256dh;
        this.auth = auth;
        this.createdAt = now;
    }

    public void changeOwner(Long employeeId, String p256dh, String auth) {
        this.employeeId = employeeId;
        this.p256dh = p256dh;
        this.auth = auth;
    }
}
