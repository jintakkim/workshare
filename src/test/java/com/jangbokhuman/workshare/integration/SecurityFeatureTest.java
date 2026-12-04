package com.jangbokhuman.workshare.integration;

import com.jangbokhuman.workshare.attendance.DayAttendance;
import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.activity.ParticipationDeniedException;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.activity.sharingshop.Preference;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jangbokhuman.workshare.config.AuthenticatedUser;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MvcResult;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;

@DisplayName("로그인·본인 확인·관리자 화면 분리")
class SecurityFeatureTest extends BusinessFeatureTestSupport {
    @Test
    @DisplayName("직원 로그인은 세션이 없어도 유지되고 로그아웃과 비밀번호 변경을 반영한다")
    void staffLoginSurvivesSessionExpiry() throws Exception {
        register("홍길동");
        MvcResult login = mockMvc.perform(loginRequest("홍길동", "staff-password").with(csrf()))
                .andExpect(status().isOk())
                .andExpect(cookie().maxAge("remember-me", (int) Duration.ofDays(90).toSeconds()))
                .andExpect(cookie().httpOnly("remember-me", true))
                .andReturn();
        Cookie rememberMe = login.getResponse().getCookie("remember-me");

        mockMvc.perform(get("/session").cookie(rememberMe))
                .andExpect(jsonPath("$.employeeId").value(employeeId("홍길동")));
        mockMvc.perform(delete("/session").cookie(rememberMe).with(csrf()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("remember-me", 0));

        rosterService.changePassword(employeeId("홍길동"), "staff-password", "Changed2!", "Changed2!");
        mockMvc.perform(get("/session").cookie(rememberMe))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("React 앱 주소에서 오는 요청만 쿠키를 실어 부를 수 있다")
    void onlyTheAppOriginMayCallWithCookies() throws Exception {
        mockMvc.perform(options("/schedule")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PUT")
                        .header("Access-Control-Request-Headers", "content-type,x-xsrf-token"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));

        mockMvc.perform(options("/schedule")
                        .header("Origin", "https://other.example")
                        .header("Access-Control-Request-Method", "PUT"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/session").header("Origin", "https://other.example"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("로그인·권한·CSRF를 검사하고 직원 입력은 본인에게만 반영한다")
    void authenticatedTemplatesAndRoleRestrictionsAndCsrfAndOwnRequests() throws Exception {
        register("홍길동");
        register("김민수");
        mockMvc.perform(get("/schedule")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/schedule").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/schedule").with(testUser("admin", "ADMIN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/leave").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/leave").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk());
        mockMvc.perform(
                        scheduleRequest(TODAY, "VACATION")
                                .with(testUser("홍길동", "STAFF")))
                .andExpect(status().isForbidden());
        mockMvc.perform(
                        scheduleRequest(TODAY, "VACATION")
                                .with(testUser("홍길동", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isOk());
        assertThat(leaveCalendarService.getCalendar(TODAY, employeeId("홍길동")).attendance())
                .isEqualTo(Attendance.VACATION);
        assertThat(leaveCalendarService.getCalendar(TODAY, employeeId("김민수")).attendance())
                .isEqualTo(Attendance.WORK);
        now("09:00");
        dailyAllocationService.allocateTodayIfDue();
        assertThat(sharingShopTasks(TODAY))
                .extracting(SharingShopTaskReader.TaskView::code)
                .containsExactlyInAnyOrder("MORNING", "EVENING");
        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase").value("READY"));
    }

    @Test
    @DisplayName("직원과 관리자 모두 실제 로그인 후 일반 나눔가게 화면으로 이동한다")
    void realFormLoginsAlwaysOpenTheGeneralSharingPage() throws Exception {
        register("홍길동");
        mockMvc.perform(
                        loginRequest("홍길동", "staff-password")
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(
                        loginRequest("admin", "test-admin-password-2026")
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(
                        loginRequest("홍길동", "wrong-password")
                                .with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("식당 직원도 로그인·휴가 신청은 가능하지만 나눔가게 선호도는 신청할 수 없다")
    void restaurantStaffCanLoginAndRequestLeaveButCannotSubmitSharingPreferences()
            throws Exception {
        registerRestaurant("강수진");
        mockMvc.perform(
                        loginRequest("강수진", "staff-password")
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/sharing-shop/time-preference").with(testUser("강수진", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canChange").value(false));
        mockMvc.perform(
                        scheduleRequest(TODAY, "AFTERNOON_HALF_DAY")
                                .with(testUser("강수진", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(
                        preferenceRequest("MORNING")
                                .with(testUser("강수진", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isForbidden());
        assertThat(leaveCalendarService.getCalendar(TODAY, employeeId("강수진")).attendance())
                .isEqualTo(Attendance.AFTERNOON_HALF_DAY);
        assertThat(sharingShopTimePreferenceRepository.count()).isZero();
    }

    @Test
    @DisplayName("조작된 배정 결과를 거절하고 자동 배정에서 식당 직군을 제외한다")
    void forgedAllocationResultsAreRejectedAndAutomaticAllocationExcludesRestaurantWorkers() {
        register("홍길동");
        registerRestaurant("강수진");
        Long cookId = employeeRepository.findByName("강수진").orElseThrow().getId();
        Long aliceId = employeeRepository.findByName("홍길동").orElseThrow().getId();
        now("08:50");
        Activity sharing = Activity.SHARING_SHOP;
        assertThatThrownBy(
                        () ->
                                assignmentGuard.validate(
                                        sharing,
                                        TODAY,
                                        WorkPeriod.MORNING,
                                        List.of(
                                                new Worker(
                                                        cookId,
                                                        "강수진",
                                                        DayAttendance.WORK))))
                .isInstanceOf(ParticipationDeniedException.class);
        dailyAllocationService.allocateTodayIfDue();
        assertThat(
                        sharingShopTasks(TODAY))
                .isNotEmpty()
                .allSatisfy(task -> assertThat(task.assignees())
                        .extracting(SharingShopTaskReader.AssigneeView::employeeId)
                        .containsExactly(aliceId));
    }

    @Test
    @DisplayName("나눔가게 시간대 선호도는 날짜·활동 코드 없이 본인에게 저장하고 CSRF를 검사한다")
    void preferenceEndpointsProtectIdentityAndCsrfAndActivitySelectionRenders() throws Exception {
        register("홍길동");
        register("김민수");
        mockMvc.perform(
                        preferenceRequest("EVENING")
                                .with(testUser("홍길동", "STAFF")))
                .andExpect(status().isForbidden());
        mockMvc.perform(
                        preferenceRequest("EVENING", "name", "김민수")
                                .with(testUser("홍길동", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isOk());
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId("홍길동")))
                .isEqualTo(Preference.EVENING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId("김민수")))
                .isEqualTo(Preference.ANY);
        mockMvc.perform(get("/sharing-shop/time-preference").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timePreference").value("EVENING"));
        mockMvc.perform(get("/sharing-shop/time-preference").with(testUser("admin", "ADMIN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/activities").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk());
        mockMvc.perform(
                        post("/admin/activities/PROGRAM/permissions")
                                .with(testUser("홍길동", "STAFF"))
                                .with(csrf())
                                .param("workGroupCode", "GENERAL")
                                .param("allowed", "true"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("관리자 계정이어도 일반 화면에는 관리자 진입 메뉴·배지를 표시하지 않는다")
    void generalPagesNeverExposeAdminNavigationEvenForAdminAccounts() throws Exception {
        register("홍길동");
        Long id = employeeRepository.findByName("홍길동").orElseThrow().getId();
        for (String path : List.of("/admin/leave", "/admin/employees/" + id, "/admin/activities/SHARING_SHOP")) {
            mockMvc.perform(get(path).with(testUser("홍길동", "STAFF"))).andExpect(status().isForbidden());
            mockMvc.perform(get(path).with(testUser("admin", "ADMIN"))).andExpect(status().isOk());
        }
    }

    @Test
    @DisplayName("로그인 전 관리자 주소를 열어도 일반 화면으로 이동하며 직원의 직접 접근은 403이다")
    void loginNeverRedirectsToTheSavedAdminUrlAndDirectAdminAccessRequiresTheAdminRole()
            throws Exception {
        register("홍길동");
        MockHttpServletRequest anonymousRequest =
                mockMvc.perform(get("/admin/leave"))
                        .andExpect(status().isUnauthorized())
                        .andReturn()
                        .getRequest();
        MockHttpSession session =
                (org.springframework.mock.web.MockHttpSession) anonymousRequest.getSession(false);
        mockMvc.perform(
                        loginRequest("admin", "test-admin-password-2026")
                                .session(session)
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/admin/leave").session(session)).andExpect(status().isOk());
        mockMvc.perform(get("/session").session(session))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        MvcResult staffLogin =
                mockMvc.perform(
                                loginRequest("홍길동", "staff-password")
                                        .with(csrf()))
                        .andExpect(status().isOk())
                        .andReturn();
        MockHttpSession staffSession =
                (org.springframework.mock.web.MockHttpSession)
                        staffLogin.getRequest().getSession(false);
        mockMvc.perform(get("/admin/leave").session(staffSession)).andExpect(status().isForbidden());
        mockMvc.perform(
                        post("/admin/employees")
                                .session(staffSession)
                                .with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("실제 로그인 세션의 직원 ID로 본인을 확인하고 요청에 넣은 타인의 ID는 무시한다")
    void authenticatedEmployeeIdDeterminesTheOwnerOfAllSelfRequests() throws Exception {
        register("홍길동");
        register("김민수");
        Long selfId = employeeId("홍길동");
        Long otherId = employeeId("김민수");
        MvcResult login =
                mockMvc.perform(
                                loginRequest("홍길동", "staff-password")
                                        .with(csrf()))
                        .andExpect(status().isOk())
                        .andReturn();
        MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
        SecurityContext securityContext =
                (SecurityContext)
                        session.getAttribute(
                                HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        assertThat(securityContext.getAuthentication().getPrincipal())
                .isInstanceOf(AuthenticatedUser.class);
        AuthenticatedUser authenticatedUser =
                (AuthenticatedUser) securityContext.getAuthentication().getPrincipal();
        assertThat(authenticatedUser.getEmployeeId()).isEqualTo(selfId);
        assertThat(authenticatedUser.getUsername()).isEqualTo("홍길동");
        assertThat(authenticatedUser.getPassword()).isNull();

        mockMvc.perform(
                        scheduleRequest(TODAY, "AFTERNOON_HALF_DAY")
                                .session(session)
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(
                        preferenceRequest("MORNING", "employeeId", String.valueOf(otherId), "name", "김민수")
                                .session(session)
                                .with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(
                        get("/session")
                                .session(session)
                                .param("employeeId", String.valueOf(otherId)))
                .andExpect(jsonPath("$.employeeId").value(selfId));

        assertThat(
                        leaveRequestRepository
                                .findByEmployeeIdAndWorkDate(selfId, TODAY)
                                .orElseThrow()
                                .getAttendance())
                .isEqualTo(Attendance.AFTERNOON_HALF_DAY);
        assertThat(
                        sharingShopTimePreferenceRepository
                                .findByEmployeeId(selfId)
                                .orElseThrow()
                                .getTimePreference())
                .isEqualTo(Preference.MORNING);
        assertThat(leaveRequestRepository.findByEmployeeIdAndWorkDate(otherId, TODAY)).isEmpty();
        assertThat(sharingShopTimePreferenceRepository.findByEmployeeId(otherId)).isEmpty();
    }
}
