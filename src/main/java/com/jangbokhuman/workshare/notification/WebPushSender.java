package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.calendar.WorkTime;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

@Slf4j
@Component
@RequiredArgsConstructor
class WebPushSender implements PushSender {
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    // Reminders older than this are useless, so the push service may drop them.
    private static final Duration TIME_TO_LIVE = Duration.ofMinutes(30);

    private final VapidKeyService vapidKeyService;
    private final WorkTime workTime;
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    @Override
    public boolean send(PushSubscription subscription, PushMessage message) {
        byte[] body = WebPushCrypto.encrypt(message.toJson().getBytes(StandardCharsets.UTF_8), subscription.getP256dh(), subscription.getAuth());
        HttpRequest request = HttpRequest.newBuilder(URI.create(subscription.getEndpoint()))
                .timeout(TIMEOUT)
                .header("Authorization", vapidKeyService.createAuthorization(subscription.getEndpoint(), workTime.getInstant()))
                .header("Content-Encoding", "aes128gcm")
                .header("Content-Type", "application/octet-stream")
                .header("TTL", String.valueOf(TIME_TO_LIVE.toSeconds()))
                .header("Urgency", "high")
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();
        try {
            int status = httpClient.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
            if (status == 404 || status == 410) {
                return false;
            }
            if (status >= 300) {
                log.warn("알림 전송이 거절되었습니다. status={} subscription={}", status, subscription.getId());
            }
        } catch (IOException error) {
            log.warn("알림 서버에 연결하지 못했습니다. subscription={}", subscription.getId(), error);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
        }
        return true;
    }
}
