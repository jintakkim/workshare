package com.jangbokhuman.workshare.employee;

// authorName is null when the message was left anonymously.
public record ProfileMessageCreated(Long recipientId, String authorName) {}
