package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.activity.ParticipationDeniedException;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

// JSON endpoints answer errors as problem+json instead of the redirects the Thymeleaf screens use.
// It runs before WebExceptionHandler, which still serves the screens that have not moved to the React app.
@RestControllerAdvice(annotations = RestController.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    private static final String ERROR_CODE_PROPERTY = "code";

    @ExceptionHandler(BusinessException.class)
    public ProblemDetail handleBusinessException(BusinessException error) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(getStatus(error.getErrorCode()), error.getMessage());
        problem.setProperty(ERROR_CODE_PROPERTY, error.getErrorCode());
        return problem;
    }

    @ExceptionHandler(ParticipationDeniedException.class)
    public ProblemDetail handleParticipationDenied(ParticipationDeniedException error) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, error.getMessage());
    }

    private HttpStatus getStatus(ErrorCode errorCode) {
        return switch (errorCode) {
            case INVALID_INPUT -> HttpStatus.BAD_REQUEST;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case DUPLICATE, CONFLICT -> HttpStatus.CONFLICT;
            case DEADLINE_PASSED, NOT_ALLOWED -> HttpStatus.UNPROCESSABLE_ENTITY;
        };
    }
}
