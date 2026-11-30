package com.jangbokhuman.workshare.notification;

import jakarta.persistence.*;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// The server's push identity. Browsers tie each subscription to this public key, so it must not change.
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Getter
public class VapidKey {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String publicKey;

    @Column(nullable = false, length = 300)
    private String privateKey;

    public VapidKey(String publicKey, String privateKey) {
        this.publicKey = publicKey;
        this.privateKey = privateKey;
    }
}
