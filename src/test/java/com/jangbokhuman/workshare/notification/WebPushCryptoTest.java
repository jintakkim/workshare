package com.jangbokhuman.workshare.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.Optional;

class WebPushCryptoTest {
    // Decrypts the way a browser does (RFC 8291 section 3 and RFC 8188), using only the browser's keys.
    @Test
    void aBrowserCanDecryptTheMessageWithItsOwnKeys() throws Exception {
        KeyPair browserKeys = WebPushCrypto.createKeyPair();
        byte[] browserPublic = WebPushCrypto.encodePublicKey((ECPublicKey) browserKeys.getPublic());
        byte[] authSecret = "sixteen byte key".getBytes(StandardCharsets.US_ASCII);
        byte[] plaintext = "{\"title\":\"보일러 켜기\"}".getBytes(StandardCharsets.UTF_8);

        byte[] body = WebPushCrypto.encrypt(plaintext, WebPushCrypto.encodeBase64(browserPublic), WebPushCrypto.encodeBase64(authSecret));

        ByteBuffer header = ByteBuffer.wrap(body);
        byte[] salt = new byte[16];
        header.get(salt);
        assertThat(header.getInt()).isEqualTo(4096);
        byte[] serverPublic = new byte[header.get()];
        header.get(serverPublic);
        byte[] ciphertext = Arrays.copyOfRange(body, header.position(), body.length);

        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(browserKeys.getPrivate());
        agreement.doPhase(WebPushCrypto.decodePublicKey(serverPublic), true);
        byte[] keyInfo = ByteBuffer.allocate(14 + 65 + 65)
                .put("WebPush: info\0".getBytes(StandardCharsets.US_ASCII)).put(browserPublic).put(serverPublic).array();
        byte[] inputKey = WebPushCrypto.expand(WebPushCrypto.extract(authSecret, agreement.generateSecret()), keyInfo, 32);
        byte[] pseudoRandomKey = WebPushCrypto.extract(salt, inputKey);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,
                new SecretKeySpec(WebPushCrypto.expand(pseudoRandomKey, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16), "AES"),
                new GCMParameterSpec(128, WebPushCrypto.expand(pseudoRandomKey, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12)));
        byte[] record = cipher.doFinal(ciphertext);

        assertThat(record[record.length - 1]).isEqualTo((byte) 2);
        assertThat(Arrays.copyOf(record, record.length - 1)).isEqualTo(plaintext);
    }

    @Test
    void theVapidTokenIsSignedForThePushServiceOrigin() throws Exception {
        KeyPair keys = WebPushCrypto.createKeyPair();
        String publicKey = WebPushCrypto.encodeBase64(WebPushCrypto.encodePublicKey((ECPublicKey) keys.getPublic()));
        VapidKeyRepository repository = mock(VapidKeyRepository.class);
        when(repository.findFirstByOrderByIdAsc())
                .thenReturn(Optional.of(new VapidKey(publicKey, WebPushCrypto.encodeBase64(keys.getPrivate().getEncoded()))));

        String authorization = new VapidKeyService(repository)
                .createAuthorization("https://fcm.googleapis.com/fcm/send/abc", Instant.ofEpochSecond(1_000));

        assertThat(authorization).startsWith("vapid t=").endsWith(", k=" + publicKey);
        String[] token = authorization.substring("vapid t=".length(), authorization.indexOf(", k=")).split("\\.");
        assertThat(new String(WebPushCrypto.decodeBase64(token[1]), StandardCharsets.UTF_8))
                .isEqualTo("{\"aud\":\"https://fcm.googleapis.com\",\"exp\":44200,\"sub\":\"mailto:support@jangbokhuman.app\"}");
        Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
        verifier.initVerify(keys.getPublic());
        verifier.update((token[0] + "." + token[1]).getBytes(StandardCharsets.US_ASCII));
        assertThat(verifier.verify(WebPushCrypto.decodeBase64(token[2]))).isTrue();
    }

    @Test
    void pushMessagesAreEscapedAsJson() {
        assertThat(new PushMessage("a\"b", "줄\n바꿈", "/x", "t").toJson())
                .isEqualTo("{\"title\":\"a\\\"b\",\"body\":\"줄\\n바꿈\",\"url\":\"/x\",\"tag\":\"t\"}");
    }
}
