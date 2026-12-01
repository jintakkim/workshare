package com.jangbokhuman.workshare.notification;

// Notifications carry no title: the body says it all, and the phone shows the app name above it.
public record PushMessage(String body, String url, String tag) {
    String toJson() {
        return "{\"title\":\"\",\"body\":" + quote(body) + ",\"url\":" + quote(url) + ",\"tag\":" + quote(tag) + "}";
    }

    private static String quote(String value) {
        StringBuilder quoted = new StringBuilder("\"");
        for (char character : value.toCharArray()) {
            switch (character) {
                case '"' -> quoted.append("\\\"");
                case '\\' -> quoted.append("\\\\");
                case '\n' -> quoted.append("\\n");
                case '\r' -> quoted.append("\\r");
                default -> {
                    if (character < 0x20) {
                        quoted.append(String.format("\\u%04x", (int) character));
                    } else {
                        quoted.append(character);
                    }
                }
            }
        }
        return quoted.append('"').toString();
    }
}
