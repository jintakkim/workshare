package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.activity.ParticipationDeniedException;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

// Every error answers as problem+json; the React app shows the detail as written.
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    private static final String OVERSIZED_PHOTO_MESSAGE = "사진은 15MB 이하의 JPG, PNG 또는 HEIC(HEIF) 파일로 선택해주세요.";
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

    // The only uploads are profile photos, so an oversized request is always a photo that is too large.
    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException error,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request
    ) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ProblemDetail.forStatusAndDetail(HttpStatus.PAYLOAD_TOO_LARGE, OVERSIZED_PHOTO_MESSAGE));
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
