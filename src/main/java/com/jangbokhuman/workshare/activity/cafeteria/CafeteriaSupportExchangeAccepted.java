package com.jangbokhuman.workshare.activity.cafeteria;

import java.time.LocalDate;

// After the swap the requester goes on targetDate and the recipient on sourceDate.
public record CafeteriaSupportExchangeAccepted(Long requesterId, Long recipientId, LocalDate sourceDate, LocalDate targetDate) {}
