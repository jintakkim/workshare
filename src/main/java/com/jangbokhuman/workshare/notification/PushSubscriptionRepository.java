package com.jangbokhuman.workshare.notification;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {
    Optional<PushSubscription> findByEndpoint(String endpoint);

    List<PushSubscription> findByEmployeeIdIn(Collection<Long> employeeIds);

    // Several reminders can find the same dead subscription at once, so delete without loading it first.
    @Transactional
    @Modifying
    @Query("""
            DELETE FROM PushSubscription subscription
            WHERE subscription.endpoint = :endpoint
            """)
    void deleteByEndpoint(String endpoint);

    @Transactional
    @Modifying
    @Query("""
            DELETE FROM PushSubscription subscription
            WHERE subscription.employeeId = :employeeId
            AND subscription.endpoint = :endpoint
            """)
    void deleteByEmployeeIdAndEndpoint(Long employeeId, String endpoint);
}
