package com.jangbokhuman.workshare.activity.cafeteria;

import java.time.LocalDate;

// sourceDate is the requester's support day, targetDate the recipient's.
public record CafeteriaSupportExchangeRequested(Long requesterId, Long recipientId, LocalDate sourceDate, LocalDate targetDate) {}
