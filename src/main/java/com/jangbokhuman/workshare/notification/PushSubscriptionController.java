package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.config.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PushSubscriptionController {
    private final PushSubscriptionService pushSubscriptionService;

    @PostMapping("/push-subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void create(@AuthenticationPrincipal AuthenticatedUser auth, @RequestBody SubscriptionRequest request) {
        SubscriptionKeys keys = request.keys() == null ? new SubscriptionKeys(null, null) : request.keys();
        pushSubscriptionService.save(auth.getEmployeeId(), request.endpoint(), keys.p256dh(), keys.auth());
    }

    @DeleteMapping("/push-subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser auth, @RequestBody SubscriptionRequest request) {
        pushSubscriptionService.delete(auth.getEmployeeId(), request.endpoint());
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<String> handleBusinessException(BusinessException error) {
        return ResponseEntity.badRequest().body(error.getMessage());
    }

    public record SubscriptionRequest(String endpoint, SubscriptionKeys keys) {}

    public record SubscriptionKeys(String p256dh, String auth) {}
}
