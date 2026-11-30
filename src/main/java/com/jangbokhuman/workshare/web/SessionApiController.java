package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.activity.ActivityRegistrationRepository;
import com.jangbokhuman.workshare.config.AuthenticatedUser;
import com.jangbokhuman.workshare.config.SpaCsrfTokenRequestHandler;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.lang.Nullable;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.event.InteractiveAuthenticationSuccessEvent;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.authentication.RememberMeServices;
import org.springframework.security.web.authentication.logout.CompositeLogoutHandler;
import org.springframework.security.web.authentication.logout.LogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.DelegatingSecurityContextRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfLogoutHandler;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Signs the React app in and out with the same session and remember-me cookies the form login uses.
@RestController
@RequestMapping("/api/session")
public class SessionApiController {
    private static final String LOGIN_FAILURE_MESSAGE = "이름 또는 비밀번호를 확인해주세요.";

    private final AuthenticationManager authenticationManager;
    private final RememberMeServices rememberMeServices;
    private final ApplicationEventPublisher applicationEventPublisher;
    private final ActivityRegistrationRepository activityRegistrationRepository;
    private final SessionAuthenticationStrategy sessionAuthenticationStrategy;
    private final LogoutHandler logoutHandler;
    private final SecurityContextHolderStrategy securityContextHolderStrategy = SecurityContextHolder.getContextHolderStrategy();
    private final SecurityContextRepository securityContextRepository = new DelegatingSecurityContextRepository(
            new RequestAttributeSecurityContextRepository(),
            new HttpSessionSecurityContextRepository()
    );

    public SessionApiController(
            AuthenticationManager authenticationManager,
            RememberMeServices rememberMeServices,
            CsrfTokenRepository csrfTokenRepository,
            ApplicationEventPublisher applicationEventPublisher,
            ActivityRegistrationRepository activityRegistrationRepository
    ) {
        this.authenticationManager = authenticationManager;
        this.rememberMeServices = rememberMeServices;
        this.applicationEventPublisher = applicationEventPublisher;
        this.activityRegistrationRepository = activityRegistrationRepository;
        // Login replaces the CSRF token; loading the new one right away puts it in this response's cookie,
        // so the app's first change after signing in already carries a valid token.
        CsrfAuthenticationStrategy csrfAuthenticationStrategy = new CsrfAuthenticationStrategy(csrfTokenRepository);
        csrfAuthenticationStrategy.setRequestHandler(new SpaCsrfTokenRequestHandler());
        this.sessionAuthenticationStrategy = new CompositeSessionAuthenticationStrategy(List.of(
                new ChangeSessionIdAuthenticationStrategy(),
                csrfAuthenticationStrategy
        ));
        this.logoutHandler = new CompositeLogoutHandler(
                (LogoutHandler) rememberMeServices,
                new CsrfLogoutHandler(csrfTokenRepository),
                new SecurityContextLogoutHandler()
        );
    }

    @GetMapping
    public SessionResponse getSession(@AuthenticationPrincipal AuthenticatedUser principal) {
        return getSessionResponse(principal);
    }

    @PostMapping
    public SessionResponse createSession(
            @Valid @RequestBody LoginRequest loginRequest,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(loginRequest.name(), loginRequest.password())
        );
        sessionAuthenticationStrategy.onAuthentication(authentication, request, response);
        SecurityContext securityContext = securityContextHolderStrategy.createEmptyContext();
        securityContext.setAuthentication(authentication);
        securityContextHolderStrategy.setContext(securityContext);
        securityContextRepository.saveContext(securityContext, request, response);
        rememberMeServices.loginSuccess(request, response, authentication);
        applicationEventPublisher.publishEvent(new InteractiveAuthenticationSuccessEvent(authentication, getClass()));
        return getSessionResponse((AuthenticatedUser) authentication.getPrincipal());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSession(HttpServletRequest request, HttpServletResponse response) {
        logoutHandler.logout(request, response, securityContextHolderStrategy.getContext().getAuthentication());
    }

    // The menu shows sharing shop screens only a member can use, such as the time preference, to members alone.
    private SessionResponse getSessionResponse(AuthenticatedUser user) {
        boolean sharingShopMember = user.getEmployeeId() != null
                && activityRegistrationRepository.existsByActivityCodeAndEmployeeId(Activity.SHARING_SHOP, user.getEmployeeId());
        return new SessionResponse(
                user.getEmployeeId(),
                user.getUsername(),
                user.isAdmin() ? Role.ADMIN : Role.STAFF,
                sharingShopMember
        );
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail handleLoginFailure() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, LOGIN_FAILURE_MESSAGE);
    }

    public record LoginRequest(@NotBlank String name, @NotBlank String password) {
    }

    public enum Role {
        ADMIN,
        STAFF
    }

    public record SessionResponse(@Nullable Long employeeId, String name, Role role, boolean sharingShopMember) {}
}
