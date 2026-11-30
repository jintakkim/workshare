package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jangbokhuman.workshare.calendar.HolidayCalendarService;
import com.jangbokhuman.workshare.attendance.Attendance;

import jakarta.servlet.RequestDispatcher;

import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.http.MediaType;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;

@DisplayName("직원 메뉴·휴일 달력·배정 결과 공개")
class NavigationFeatureTest extends BusinessFeatureTestSupport {
    @Test
    @DisplayName("관리자 화면 API는 직원이 없어도 열리고 직원은 쓸 수 없다")
    void adminMenuRendersOnlyTheSelectedFeatureIncludingEmptyEmployeeState() throws Exception {
        for (String path : List.of("/api/admin/leave", "/api/admin/employees", "/api/admin/holidays", "/api/admin/activities")) {
            mockMvc.perform(get(path).with(testUser("admin", "ADMIN"))).andExpect(status().isOk());
            mockMvc.perform(get(path).with(testUser("홍길동", "STAFF"))).andExpect(status().isForbidden());
        }
        mockMvc.perform(get("/api/admin/leave").with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.employees").isEmpty())
                .andExpect(jsonPath("$.selectedEmployeeId").doesNotExist());
        mockMvc.perform(
                        get("/api/admin/leave")
                                .param("date", TODAY.plusMonths(1).withDayOfMonth(1).toString())
                                .with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month").value("2026-12"));
        mockMvc.perform(get("/api/admin/tasks").with(testUser("admin", "ADMIN")))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("직원과 관리자 모두 서버 기준 오늘 날짜와 마감 시각을 받는다")
    void todayAndDeadlinesComeFromTheServerClock() throws Exception {
        register("홍길동");
        for (String role : List.of("STAFF", "ADMIN")) {
            mockMvc.perform(get("/api/today").with(testUser(role.equals("ADMIN") ? "admin" : "홍길동", role)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.date").value("2026-11-04"))
                    .andExpect(jsonPath("$.leaveCutoff").value("08:49:00"))
                    .andExpect(jsonPath("$.allocationResultTime").value("08:50:00"));
        }
        mockMvc.perform(get("/api/schedule")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("전체 휴가 일정은 로그인한 직원과 관리자에게 날짜별 휴가 종류를 보여준다")
    void teamLeaveCalendarShowsOnlyLeaveForTheSelectedDate() throws Exception {
        register("홍길동");
        Map<String, Attendance> leaves = Map.of(
                "김민수", Attendance.VACATION,
                "이서연", Attendance.SICK_LEAVE,
                "박지훈", Attendance.MORNING_HALF_DAY,
                "정하늘", Attendance.AFTERNOON_HALF_DAY
        );
        for (Map.Entry<String, Attendance> leave : leaves.entrySet()) {
            rosterService.registerEmployee(leave.getKey(), "staff-password", "THIRD_FLOOR");
            leaveRequestService.save(employeeId(leave.getKey()), TODAY, leave.getValue());
        }
        leaveRequestService.save(employeeId("홍길동"), TODAY, Attendance.WORK);
        leaveRequestService.save(employeeId("홍길동"), TODAY.plusDays(1), Attendance.VACATION);

        mockMvc.perform(get("/api/team-schedule").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.selectedDate").value("2026-11-04"))
                .andExpect(jsonPath("$.days[?(@.date == '2026-11-04')].leaveCount").value(org.hamcrest.Matchers.contains(4)))
                .andExpect(jsonPath("$.selectedLeaves[*].employeeName").value(org.hamcrest.Matchers.containsInAnyOrder(leaves.keySet().toArray())))
                .andExpect(jsonPath("$.selectedLeaves[?(@.employeeName == '박지훈')].attendance").value(org.hamcrest.Matchers.contains("MORNING_HALF_DAY")));

        mockMvc.perform(get("/api/team-schedule").with(testUser("admin", "ADMIN")).param("date", TODAY.plusDays(1).toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.selectedLeaves[*].employeeName").value(org.hamcrest.Matchers.contains("홍길동")));
        mockMvc.perform(get("/api/team-schedule").with(testUser("홍길동", "STAFF")).param("date", "2026-12-01"))
                .andExpect(jsonPath("$.selectedLeaves").isEmpty());
        mockMvc.perform(get("/api/team-schedule")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("휴가 사용 내역은 직원 본인의 종류별 횟수와 날짜별 기록을 준다")
    void leaveHistoryHasItsOwnStaffPage() throws Exception {
        register("홍길동");
        leaveRequestService.save(employeeId("홍길동"), TODAY, Attendance.VACATION);

        mockMvc.perform(get("/api/leave-history").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.counts[0].attendance").value("VACATION"))
                .andExpect(jsonPath("$.counts[0].days").value(1))
                .andExpect(jsonPath("$.entries[0].date").value("2026-11-04"));

        mockMvc.perform(get("/api/leave-history").with(testUser("admin", "ADMIN")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("08:50 전에는 예정 인원만 보여주고 08:50부터 저장된 배정 결과를 공개한다")
    void sharingApiPreviewsCountsAndRevealsPersistedAssignmentsAtEightFifty() throws Exception {
        for (String name : List.of("홍길동", "김민수", "이서연", "박지훈", "최유진")) register(name);
        registerRestaurant("강수진");
        leaveRequestService.save(employeeId("홍길동"), TODAY, Attendance.AFTERNOON_HALF_DAY);
        leaveRequestService.save(employeeId("김민수"), TODAY, Attendance.VACATION);
        leaveRequestService.save(employeeId("이서연"), TODAY, Attendance.SICK_LEAVE);
        String url = "/api/sharing-shop/days/" + TODAY;
        now("08:49:09");
        mockMvc.perform(get(url).with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase").value("WAITING"))
                .andExpect(jsonPath("$.refreshAt").value("2026-11-03T23:50:00Z"))
                .andExpect(jsonPath("$.participants.length()").value(3))
                .andExpect(jsonPath("$.leaves.length()").value(2))
                .andExpect(jsonPath("$.morningSlots").value(2))
                .andExpect(jsonPath("$.eveningSlots").value(2));
        assertThat(workTaskRepository.count()).isZero();
        now("08:49:10");
        dailyAllocationService.allocateTodayIfDue();
        long taskCount = workTaskRepository.count();
        now("08:49:59.999");
        mockMvc.perform(get(url).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.phase").value("WAITING"))
                .andExpect(jsonPath("$.morning.length()").value(0));
        now("08:50:00");
        mockMvc.perform(get(url).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.phase").value("READY"))
                .andExpect(jsonPath("$.morning.length()").value(2))
                .andExpect(jsonPath("$.evening.length()").value(2))
                .andExpect(jsonPath("$.warnings").value(org.hamcrest.Matchers.containsInAnyOrder(
                        "오전 기계실 인원 부족: 상주할 직원이 없습니다.",
                        "오후 기계실 인원 부족: 상주할 직원이 없습니다.")));
        assertThat(workTaskRepository.count()).isEqualTo(taskCount);
        mockMvc.perform(get(url)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/today")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("배정 지연은 준비 중으로 표시하고 토·일·사유 없는 휴일에는 배정하지 않는다")
    void sharingApiHandlesDelayedSchedulerWeekendsAndBlankHolidayReasons() throws Exception {
        register("홍길동");
        now("08:50:00");
        mockMvc.perform(get("/api/sharing-shop/days/" + TODAY).with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.phase").value("PREPARING"))
                .andExpect(jsonPath("$.morning.length()").value(0));
        assertThat(workTaskRepository.count()).isZero();
        dailyAllocationService.allocateTodayIfDue();
        mockMvc.perform(get("/api/sharing-shop/days/" + TODAY).with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.phase").value("READY"))
                .andExpect(jsonPath("$.morningSlots").value(1))
                .andExpect(jsonPath("$.eveningSlots").value(1));
        LocalDate future = TODAY.plusDays(1);
        holidayService.addHoliday(future, null);
        assertThat(holidayCalendarService.getHolidayCalendar(future).holidayName()).isEmpty();
        assertThat(holidayCalendarService.getHolidayCalendar(future).cells())
                .filteredOn(c -> c.date().equals(future))
                .allMatch(HolidayCalendarService.Cell::registered);
        mockMvc.perform(get("/api/sharing-shop/days/" + future).with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.phase").value("OFF"))
                .andExpect(jsonPath("$.morningSlots").value(0));
        mockMvc.perform(get("/api/admin/holidays").param("date", future.toString()).with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days[?(@.date == '" + future + "')].registered").value(org.hamcrest.Matchers.contains(true)));
        holidayService.removeHoliday(future);
        assertThat(holidayCalendarService.getHolidayCalendar(future).holidayName()).isNull();
        mockMvc.perform(get("/api/sharing-shop/days/2026-11-07").with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.phase").value("OFF"));
        for (String date : List.of("1999-01-01", "2101-01-01")) {
            mockMvc.perform(get("/api/sharing-shop/days/" + date).with(testUser("admin", "ADMIN")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.date").value(date));
        }
    }

    @Test
    @DisplayName("예상하지 못한 서버 오류는 저장 원인을 짐작하지 않고 공통 문구로 안내한다")
    void unexpectedServerErrorsShowTheCommonRetryMessage() throws Exception {
        register("홍길동");
        mockMvc.perform(get("/error")
                        .with(testUser("홍길동", "STAFF"))
                        .requestAttr(RequestDispatcher.ERROR_STATUS_CODE, 500)
                        .requestAttr(RequestDispatcher.ERROR_EXCEPTION, new IllegalStateException("동시에 저장된 행"))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요."))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("동시에 저장"))));
    }
}
