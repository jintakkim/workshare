package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.config.AuthenticatedUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// A device turns notifications on by handing over its browser push subscription, and off by taking it back.
@RestController
@RequestMapping("/api/push-subscriptions")
@RequiredArgsConstructor
public class PushSubscriptionApiController {
    private final PushSubscriptionService pushSubscriptionService;
    private final VapidKeyService vapidKeyService;

    @GetMapping("/public-key")
    public PublicKey getPublicKey() {
        return new PublicKey(vapidKeyService.getPublicKey());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void create(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody SubscriptionRequest request) {
        pushSubscriptionService.save(user.getEmployeeId(), request.endpoint(), request.keys().p256dh(), request.keys().auth());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody SubscriptionRemoval removal) {
        pushSubscriptionService.delete(user.getEmployeeId(), removal.endpoint());
    }

    public record PublicKey(String publicKey) {}

    public record SubscriptionRequest(@NotBlank String endpoint, @NotNull @Valid SubscriptionKeys keys) {}

    public record SubscriptionKeys(@NotBlank String p256dh, @NotBlank String auth) {}

    public record SubscriptionRemoval(@NotBlank String endpoint) {}
}
