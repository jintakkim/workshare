package com.jangbokhuman.workshare.notification;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.PrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Duration;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class VapidKeyService {
    private static final Duration TOKEN_LIFETIME = Duration.ofHours(12);
    private static final String CONTACT = "mailto:support@jangbokhuman.app";
    private static final String TOKEN_HEADER = WebPushCrypto.encodeBase64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));

    private final VapidKeyRepository vapidKeyRepository;
    private volatile VapidKey vapidKey;

    public String getPublicKey() {
        return getVapidKey().getPublicKey();
    }

    String createAuthorization(String endpoint, Instant now) {
        URI uri = URI.create(endpoint);
        String audience = uri.getScheme() + "://" + uri.getAuthority();
        String claims = "{\"aud\":\"" + audience + "\",\"exp\":" + now.plus(TOKEN_LIFETIME).getEpochSecond() + ",\"sub\":\"" + CONTACT + "\"}";
        String content = TOKEN_HEADER + "." + WebPushCrypto.encodeBase64(claims.getBytes(StandardCharsets.UTF_8));
        PrivateKey privateKey = WebPushCrypto.decodePrivateKey(WebPushCrypto.decodeBase64(getVapidKey().getPrivateKey()));
        String token = content + "." + WebPushCrypto.encodeBase64(WebPushCrypto.sign(privateKey, content.getBytes(StandardCharsets.US_ASCII)));
        return "vapid t=" + token + ", k=" + getPublicKey();
    }

    private VapidKey getVapidKey() {
        VapidKey loaded = vapidKey;
        if (loaded == null) {
            loaded = loadOrCreate();
            vapidKey = loaded;
        }
        return loaded;
    }

    private synchronized VapidKey loadOrCreate() {
        return vapidKeyRepository.findFirstByOrderByIdAsc().orElseGet(() -> {
            KeyPair keyPair = WebPushCrypto.createKeyPair();
            return vapidKeyRepository.save(new VapidKey(
                    WebPushCrypto.encodeBase64(WebPushCrypto.encodePublicKey((ECPublicKey) keyPair.getPublic())),
                    WebPushCrypto.encodeBase64(keyPair.getPrivate().getEncoded())
            ));
        });
    }
}
