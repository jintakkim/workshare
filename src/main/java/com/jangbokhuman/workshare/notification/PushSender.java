package com.jangbokhuman.workshare.notification;

public interface PushSender {
    // Returns false when the push service says the subscription no longer exists.
    boolean send(PushSubscription subscription, PushMessage message);
}
