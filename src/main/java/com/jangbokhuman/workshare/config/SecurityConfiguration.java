package com.jangbokhuman.workshare.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationEventPublisher;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.RememberMeServices;
import org.springframework.security.web.authentication.rememberme.TokenBasedRememberMeServices;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;

import java.time.Duration;

@Configuration
public class SecurityConfiguration {
    @Bean
    PasswordEncoder createPasswordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager createAuthenticationManager(
            UserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder,
            AuthenticationEventPublisher authenticationEventPublisher
    ) {
        DaoAuthenticationProvider authenticationProvider = new DaoAuthenticationProvider(userDetailsService);
        authenticationProvider.setPasswordEncoder(passwordEncoder);
        ProviderManager authenticationManager = new ProviderManager(authenticationProvider);
        authenticationManager.setAuthenticationEventPublisher(authenticationEventPublisher);
        return authenticationManager;
    }

    // Shared by the remember-me filter and the session API, so both sign the cookie the same way.
    @Bean
    RememberMeServices createRememberMeServices(
            UserDetailsService userDetailsService,
            WorkSettings workSettings,
            @Value("${server.servlet.session.cookie.secure:false}") boolean secureCookies
    ) {
        TokenBasedRememberMeServices rememberMeServices = new TokenBasedRememberMeServices(workSettings.rememberMeKey(), userDetailsService);
        rememberMeServices.setAlwaysRemember(true);
        rememberMeServices.setTokenValiditySeconds((int) Duration.ofDays(90).toSeconds());
        rememberMeServices.setUseSecureCookie(secureCookies);
        return rememberMeServices;
    }

    // The token lives in a readable cookie so the React app can echo it in the X-XSRF-TOKEN header.
    @Bean
    CsrfTokenRepository createCsrfTokenRepository(@Value("${server.servlet.session.cookie.secure:false}") boolean secureCookies) {
        CookieCsrfTokenRepository csrfTokenRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfTokenRepository.setCookieCustomizer(cookie -> cookie.path("/").secure(secureCookies).sameSite("Lax"));
        return csrfTokenRepository;
    }

    @Bean
    SecurityFilterChain createSecurityFilterChain(
            HttpSecurity httpSecurity,
            WorkSettings workSettings,
            RememberMeServices rememberMeServices,
            CsrfTokenRepository csrfTokenRepository
    ) throws Exception {
        return httpSecurity
                .authorizeHttpRequests(
                        auth ->
                                auth.requestMatchers("/error", "/actuator/health")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.POST, "/api/session")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.DELETE, "/api/session")
                                        .permitAll()
                                        .requestMatchers("/api/admin/**")
                                        .hasRole("ADMIN")
                                        .requestMatchers(HttpMethod.GET, "/api/cafeteria-support/schedule")
                                        .hasAnyRole("STAFF", "ADMIN")
                                        .requestMatchers("/api/cafeteria-support/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(
                                                "/api/sharing-shop/time-preference",
                                                "/api/schedule",
                                                "/api/schedule/**",
                                                "/api/leave-history",
                                                "/api/pay",
                                                "/api/pay/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.POST, "/api/employees/*/messages", "/api/facility-chores/*/completions")
                                        .hasRole("STAFF")
                                        .requestMatchers("/api/push-subscriptions", "/api/push-subscriptions/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.PUT, "/api/employees/*/messages/*", "/api/employees/*/password", "/api/employees/*/service-period")
                                        .hasRole("STAFF")
                                        .anyRequest()
                                        .authenticated())
                .csrf(
                        csrf ->
                                csrf.csrfTokenRepository(csrfTokenRepository)
                                        .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()))
                // Spring only answers the API now, so a missing login is a 401 the app turns into its login screen.
                .exceptionHandling(errors -> errors.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .rememberMe(rememberMe -> rememberMe
                        .rememberMeServices(rememberMeServices)
                        .key(workSettings.rememberMeKey()))
                .logout(AbstractHttpConfigurer::disable)
                .build();
    }
}
