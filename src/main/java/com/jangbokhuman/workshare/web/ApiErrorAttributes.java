package com.jangbokhuman.workshare.web;

import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.boot.web.servlet.error.DefaultErrorAttributes;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.WebRequest;

import java.util.Map;

// Errors no handler classified (a failed query, a bug) reach /error. They get one calm message and never the
// exception's own text, which could guess wrongly at the cause or expose internals.
@Component
public class ApiErrorAttributes extends DefaultErrorAttributes {
    private static final String SERVER_ERROR_MESSAGE = "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

    @Override
    public Map<String, Object> getErrorAttributes(WebRequest webRequest, ErrorAttributeOptions options) {
        Map<String, Object> attributes = super.getErrorAttributes(webRequest, options);
        if (attributes.get("status") instanceof Integer status && status >= 500) {
            attributes.put("detail", SERVER_ERROR_MESSAGE);
        }
        return attributes;
    }
}
