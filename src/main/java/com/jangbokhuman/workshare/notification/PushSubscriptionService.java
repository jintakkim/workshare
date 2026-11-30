package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PushSubscriptionService {
    // Only browser push services, so a crafted subscription cannot make the server call arbitrary hosts.
    private static final List<String> PUSH_SERVICE_HOSTS = List.of(
            "fcm.googleapis.com",
            ".push.apple.com",
            ".push.services.mozilla.com",
            ".notify.windows.com"
    );

    private final PushSubscriptionRepository pushSubscriptionRepository;
    private final WorkTime workTime;

    // The same browser keeps its endpoint, so a re-subscribe or another login on it moves the row to that employee.
    @Transactional
    public void save(Long employeeId, String endpoint, String p256dh, String auth) {
        validate(endpoint, p256dh, auth);
        PushSubscription subscription = pushSubscriptionRepository.findByEndpoint(endpoint)
                .orElseGet(() -> new PushSubscription(employeeId, endpoint, p256dh, auth, workTime.getInstant()));
        subscription.changeOwner(employeeId, p256dh, auth);
        pushSubscriptionRepository.save(subscription);
    }

    @Transactional
    public void delete(Long employeeId, String endpoint) {
        pushSubscriptionRepository.deleteByEmployeeIdAndEndpoint(employeeId, endpoint);
    }

    private void validate(String endpoint, String p256dh, String auth) {
        if (endpoint == null || endpoint.length() > PushSubscription.MAX_ENDPOINT_LENGTH || !endpoint.startsWith("https://")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알림 주소가 올바르지 않습니다.");
        }
        try {
            String host = URI.create(endpoint).getHost();
            if (host == null || PUSH_SERVICE_HOSTS.stream().noneMatch(allowed -> host.equals(allowed) || allowed.startsWith(".") && host.endsWith(allowed))) {
                throw new IllegalArgumentException();
            }
            WebPushCrypto.decodePublicKey(WebPushCrypto.decodeBase64(p256dh));
            if (WebPushCrypto.decodeBase64(auth).length != 16) {
                throw new IllegalArgumentException();
            }
        } catch (RuntimeException error) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알림 구독 정보가 올바르지 않습니다.");
        }
    }
}
