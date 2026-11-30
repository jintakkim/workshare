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
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.time.Duration;
import java.util.List;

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
    // The app runs on the parent domain, so the cookie is set there for its script to read. It has its own name
    // because phones that used the old single-address site still hold a stale XSRF-TOKEN for that domain.
    @Bean
    CsrfTokenRepository createCsrfTokenRepository(
            @Value("${server.servlet.session.cookie.secure:false}") boolean secureCookies,
            @Value("${app.cookie-domain:}") String cookieDomain
    ) {
        CookieCsrfTokenRepository csrfTokenRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfTokenRepository.setCookieName("WORKSHARE-XSRF");
        csrfTokenRepository.setCookieCustomizer(cookie -> cookie
                .path("/")
                .domain(cookieDomain.isBlank() ? null : cookieDomain)
                .secure(secureCookies)
                .sameSite("Lax"));
        return csrfTokenRepository;
    }

    // The React app is served from its own address and calls this server with the login cookie.
    private static CorsConfigurationSource createCorsConfigurationSource(List<String> allowedOrigins) {
        CorsConfiguration corsConfiguration = new CorsConfiguration();
        corsConfiguration.setAllowedOrigins(allowedOrigins);
        corsConfiguration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE"));
        corsConfiguration.setAllowedHeaders(List.of("Accept", "Content-Type", "X-XSRF-TOKEN"));
        corsConfiguration.setAllowCredentials(true);
        corsConfiguration.setMaxAge(Duration.ofHours(1));
        UrlBasedCorsConfigurationSource corsConfigurationSource = new UrlBasedCorsConfigurationSource();
        corsConfigurationSource.registerCorsConfiguration("/**", corsConfiguration);
        return corsConfigurationSource;
    }

    @Bean
    SecurityFilterChain createSecurityFilterChain(
            HttpSecurity httpSecurity,
            WorkSettings workSettings,
            RememberMeServices rememberMeServices,
            CsrfTokenRepository csrfTokenRepository,
            @Value("${app.allowed-origins}") List<String> allowedOrigins
    ) throws Exception {
        return httpSecurity
                .cors(cors -> cors.configurationSource(createCorsConfigurationSource(allowedOrigins)))
                .authorizeHttpRequests(
                        auth ->
                                auth.requestMatchers("/error", "/actuator/health")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.POST, "/session")
                                        .permitAll()
                                        .requestMatchers(HttpMethod.DELETE, "/session")
                                        .permitAll()
                                        .requestMatchers("/admin/**")
                                        .hasRole("ADMIN")
                                        .requestMatchers(HttpMethod.GET, "/cafeteria-support/schedule")
                                        .hasAnyRole("STAFF", "ADMIN")
                                        .requestMatchers("/cafeteria-support/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(
                                                "/sharing-shop/time-preference",
                                                "/schedule",
                                                "/schedule/**",
                                                "/leave-history",
                                                "/pay",
                                                "/pay/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.POST, "/employees/*/messages", "/facility-chores/*/completions")
                                        .hasRole("STAFF")
                                        .requestMatchers("/push-subscriptions", "/push-subscriptions/**")
                                        .hasRole("STAFF")
                                        .requestMatchers(HttpMethod.PUT, "/employees/*/messages/*", "/employees/*/password", "/employees/*/service-period")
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
