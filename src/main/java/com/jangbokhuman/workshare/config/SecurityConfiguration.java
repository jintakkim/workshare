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
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.DelegatingAuthenticationEntryPoint;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;
import org.springframework.security.web.authentication.RememberMeServices;
import org.springframework.security.web.authentication.rememberme.TokenBasedRememberMeServices;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

import java.time.Duration;
import java.util.LinkedHashMap;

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

    private AuthenticationEntryPoint createAuthenticationEntryPoint() {
        LinkedHashMap<RequestMatcher, AuthenticationEntryPoint> entries = new LinkedHashMap<>();
        entries.put(PathPatternRequestMatcher.withDefaults().matcher("/api/**"), new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED));
        DelegatingAuthenticationEntryPoint entryPoint = new DelegatingAuthenticationEntryPoint(entries);
        entryPoint.setDefaultEntryPoint(new LoginUrlAuthenticationEntryPoint("/login"));
        return entryPoint;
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
                                auth.requestMatchers(
                                                "/login",
                                                "/style*.css",
                                                "/admin*.js",
                                                "/forms*.js",
                                                "/signin*.js",
                                                "/manifest*.json",
                                                "/sw.js",
                                                "/pwa*.js",
                                                "/icon-*.png",
                                                "/apple-touch-icon*.png",
                                                "/favicon*.svg",
                                                "/fonts/**",
                                                "/images/**",
                                                "/error",
                                                "/actuator/health")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.POST, "/api/session")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.DELETE, "/api/session")
                                        .permitAll()
                                        .requestMatchers("/admin", "/admin/**")
                                        .hasRole("ADMIN")
                                        .requestMatchers(HttpMethod.GET, "/cafeteria-support/schedule", "/leave/team")
                                        .hasAnyRole("STAFF", "ADMIN")
                                        .requestMatchers(HttpMethod.PUT, "/leave/*", "/sharing-shop/time-preference")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.POST, "/employees/*/messages")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.PUT, "/employees/*/messages/*")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.DELETE, "/employees/*/messages/*")
                                        .hasRole("STAFF")
                                        .requestMatchers(
                                                "/employees/me",
                                                "/leave/history",
                                                "/pay",
                                                "/pay/**",
                                                "/cafeteria-support",
                                                "/cafeteria-support/**")
                                        .hasRole("STAFF")
                                        .anyRequest()
                                        .authenticated())
                .csrf(
                        csrf ->
                                csrf.csrfTokenRepository(csrfTokenRepository)
                                        .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()))
                .exceptionHandling(
                        errors -> errors.authenticationEntryPoint(createAuthenticationEntryPoint()))
                .formLogin(
                        login ->
                                login.loginPage("/login")
                                        .usernameParameter("name")
                                        .defaultSuccessUrl("/sharing-shop", true)
                                        .permitAll())
                .rememberMe(rememberMe -> rememberMe
                        .rememberMeServices(rememberMeServices)
                        .key(workSettings.rememberMeKey()))
                .logout(logout -> logout.logoutSuccessUrl("/login?logout"))
                .build();
    }
}
