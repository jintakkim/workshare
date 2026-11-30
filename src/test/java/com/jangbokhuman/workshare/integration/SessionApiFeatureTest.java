package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.support.WebTestUtils;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@DisplayName("React 앱 로그인 API")
class SessionApiFeatureTest extends BusinessFeatureTestSupport {
    private static final String LOGIN_BODY = """
            {"name": "홍길동", "password": "staff-password"}
            """;

    @Autowired CsrfTokenRepository csrfTokenRepository;

    @Test
    @DisplayName("로그인하면 세션과 자동 로그인 쿠키가 생기고 로그아웃하면 둘 다 지운다")
    void loginKeepsTheSessionAndRememberMeCookieUntilLogout() throws Exception {
        register("홍길동");
        mockMvc.perform(post("/api/session").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("""
                        {"name": "홍길동", "password": "wrong-password"}
                        """))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("이름 또는 비밀번호를 확인해주세요."));

        MvcResult login = mockMvc.perform(post("/api/session").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(LOGIN_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employeeId").value(employeeId("홍길동")))
                .andExpect(jsonPath("$.name").value("홍길동"))
                .andExpect(jsonPath("$.role").value("STAFF"))
                .andExpect(cookie().httpOnly("remember-me", true))
                .andReturn();
        MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
        Cookie rememberMe = login.getResponse().getCookie("remember-me");

        mockMvc.perform(get("/api/session").session(session))
                .andExpect(jsonPath("$.name").value("홍길동"));
        mockMvc.perform(get("/api/session").cookie(rememberMe))
                .andExpect(jsonPath("$.role").value("STAFF"));
        mockMvc.perform(delete("/api/session").session(session).cookie(rememberMe).with(csrf()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("remember-me", 0));
        assertThat(session.isInvalid()).isTrue();
        mockMvc.perform(get("/api/session"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("관리자는 직원 ID 없이 관리자 역할로 로그인한다")
    void adminLoginHasNoEmployeeId() throws Exception {
        mockMvc.perform(post("/api/session").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("""
                        {"name": "admin", "password": "test-admin-password-2026"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employeeId").doesNotExist())
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    @DisplayName("변경 요청은 XSRF-TOKEN 쿠키 값을 헤더로 보내야 받아들인다")
    void changesNeedTheCsrfCookieEchoedInTheHeader() throws Exception {
        register("홍길동");
        mockMvc.perform(post("/api/session").with(cookieCsrfTokens()).contentType(MediaType.APPLICATION_JSON).content(LOGIN_BODY))
                .andExpect(status().isForbidden());

        Cookie csrfCookie = mockMvc.perform(get("/api/session").with(cookieCsrfTokens()))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getCookie("XSRF-TOKEN");
        assertThat(csrfCookie).isNotNull();
        assertThat(csrfCookie.isHttpOnly()).isFalse();

        MvcResult login = mockMvc.perform(post("/api/session")
                        .with(cookieCsrfTokens())
                        .cookie(csrfCookie)
                        .header("X-XSRF-TOKEN", csrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(LOGIN_BODY))
                .andExpect(status().isOk())
                .andReturn();

        // Login rotates the token and hands the new one back at once, so the next change can use it.
        Cookie rotated = java.util.Arrays.stream(login.getResponse().getCookies())
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN") && !cookie.getValue().isEmpty())
                .reduce((first, second) -> second)
                .orElseThrow();
        assertThat(rotated.getValue()).isNotEqualTo(csrfCookie.getValue());
        MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
        mockMvc.perform(put("/api/sharing-shop/time-preference")
                        .with(cookieCsrfTokens())
                        .session(session)
                        .cookie(rotated)
                        .header("X-XSRF-TOKEN", rotated.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"timePreference\": \"MORNING\"}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("API는 잘못된 입력과 로그인 필요를 리다이렉트 없이 상태 코드로 알린다")
    void apiErrorsAreProblemDetailsNotRedirects() throws Exception {
        register("홍길동");
        mockMvc.perform(get("/api/sharing-shop/days/not-a-date").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        mockMvc.perform(post("/api/session").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
        mockMvc.perform(get("/api/sharing-shop/days/2026-11-04"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist("Location"));
    }

    // csrf() in other tests swaps the filter's repository for a session-backed test double, so this
    // puts the application's cookie repository back to exercise what the browser really does.
    private RequestPostProcessor cookieCsrfTokens() {
        return request -> {
            WebTestUtils.setCsrfTokenRepository(request, csrfTokenRepository);
            return request;
        };
    }
}
