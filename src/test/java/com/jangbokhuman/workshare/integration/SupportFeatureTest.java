package com.jangbokhuman.workshare.integration;

import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeCleanupScheduler;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeService;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.activity.sharingshop.Preference;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.test.context.TestPropertySource;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;

@DisplayName("월별 지원표·직원 간 지원일 맞교환")
@TestPropertySource(properties = {
        "app.sharing-shop-quotas.3.morning=1",
        "app.sharing-shop-quotas.3.evening=2"
})
class SupportFeatureTest extends BusinessFeatureTestSupport {
    @Test
    @DisplayName("식당지원 날 오전에 쉬는 휴가를 저장하면 저장은 하고 직원과 관리자에게 겹친다고 알린다")
    void warnsWhenLeaveOverlapsCafeteriaSupport() throws Exception {
        register("홍길동");
        LocalDate supportDay = TODAY.plusDays(1);
        supportOn(supportDay, "홍길동");
        Long id = employeeId("홍길동");

        mockMvc.perform(scheduleRequest(supportDay, "VACATION").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.warning").value("11월 5일은 식당지원 날이에요. 지원일을 바꾸거나 관리자에게 알려 주세요."));
        mockMvc.perform(scheduleRequest(supportDay, "AFTERNOON_HALF_DAY").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.warning").value(org.hamcrest.Matchers.nullValue()));
        mockMvc.perform(adminLeaveRequest(id, supportDay, "MORNING_HALF_DAY").with(testUser("admin", "ADMIN")).with(csrf()))
                .andExpect(jsonPath("$.warning").value("홍길동 님은 11월 5일 식당지원 명단에 있어요. 대신 갈 사람을 정해주세요."));
        mockMvc.perform(scheduleRequest(TODAY.plusDays(2), "VACATION").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(jsonPath("$.warning").value(org.hamcrest.Matchers.nullValue()));
        assertThat(leaveCalendarService.getCalendar(supportDay, id).attendance()).isEqualTo(Attendance.MORNING_HALF_DAY);
    }

    @Test
    @DisplayName("식당지원자를 오전·오후 업무의 자동 배정에서 제외한다")
    void scheduledSupportIsExcludedFromAutomaticShiftAssignments()
            throws Exception {
        for (String name : List.of("홍길동", "김민수", "이서연", "박지훈", "최유진")) register(name);
        sharingShopTimePreferenceService.save(employeeId("박지훈"), Preference.EVENING);
        sharingShopTimePreferenceService.save(employeeId("최유진"), Preference.EVENING);
        supportOn(TODAY, "홍길동", "김민수");
        assertThat(sharingShopWorkers(TODAY))
                .extracting(Worker::name)
                .containsExactlyInAnyOrder("이서연", "박지훈", "최유진");
        sharingShopTimePreferenceService.save(employeeId("홍길동"), Preference.EVENING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId("홍길동")))
                .isEqualTo(Preference.EVENING);
        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.participants.length()").value(3))
                .andExpect(jsonPath("$.excluded.length()").value(2))
                .andExpect(jsonPath("$.morningSlots").value(2))
                .andExpect(jsonPath("$.eveningSlots").value(2));
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> tasks =
                sharingShopTasks(TODAY);
        assertThat(task(tasks, "MORNING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::name)
                .hasSize(2)
                .contains("이서연");
        assertThat(task(tasks, "EVENING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::name)
                .containsExactlyInAnyOrder("박지훈", "최유진");
        assertThat(tasks)
                .allSatisfy(
                        t ->
                                assertThat(t.assignees())
                                        .extracting(SharingShopTaskReader.AssigneeView::name)
                                        .doesNotContain("홍길동", "김민수"));
    }

    @Test
    @DisplayName("식당지원은 나눔가게 가입을 유지하고 당일 휴가와 겹치지 않는다")
    void cafeteriaSupportPreservesSharingShopMembershipAndRejectsLeaveConflicts() {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "홍길동");
        assertThat(sharingShopWorkers(TODAY))
                .extracting(Worker::name)
                .containsExactlyInAnyOrder("김민수", "이서연");
        assertThat(activityRegistrationRepository.findEmployeeIdsByActivityCode(Activity.SHARING_SHOP)).hasSize(3);
        assertThat(cafeteriaSupportAssignmentRepository.count()).isEqualTo(1);
        leaveRequestService.save(employeeId("이서연"), TODAY, Attendance.VACATION);
        assertThatThrownBy(() -> supportOn(TODAY, "이서연")).hasMessageContaining("휴가");
    }

    @Test
    @DisplayName("휴가와 지원표는 당일 08:49에 함께 마감한다")
    void supportAndLeaveCloseAtEightFortyNine() {
        register("홍길동");
        register("김민수");
        now("08:48:59.999999999");
        supportOn(TODAY, "홍길동");
        now("08:49:00");
        assertThatThrownBy(
                        () ->
                                leaveRequestService.save(
                                        employeeId("홍길동"), TODAY, Attendance.VACATION))
                .hasMessageContaining("마감");
        assertThatThrownBy(() -> supportOn(TODAY, "김민수")).hasMessageContaining("08:49");
    }

    @Test
    @DisplayName("상대방 수락 전에는 표를 유지하고 수락하면 두 지원일을 함께 교환한다")
    void supportExchangeRequiresRecipientConsentAndSwapsBothDatesAtomically() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "홍길동");
        supportOn(TODAY.plusDays(1), "김민수");
        Long source = supportEntry(TODAY, "홍길동"),
                target = supportEntry(TODAY.plusDays(1), "김민수");
        mockMvc.perform(
                        post("/cafeteria-support/exchange-requests")
                                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                                .content("{\"sourceId\": " + source + ", \"targetId\": " + target + "}")
                                .with(testUser("이서연", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isForbidden());
        cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target);
        assertThat(cafeteriaSupportAssignmentRepository.findById(source).orElseThrow().getEmployeeId())
                .isEqualTo(employeeId("홍길동"));
        Long request = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();
        assertThat(cafeteriaSupportExchangeService.getExchangePage(employeeId("김민수"), null).incoming())
                .hasSize(1);
        mockMvc.perform(
                        post("/cafeteria-support/exchange-requests/" + request + "/acceptance")
                                .with(testUser("이서연", "STAFF"))
                                .with(csrf()))
                .andExpect(status().isForbidden());
        now("08:48:59");
        cafeteriaSupportExchangeService.accept(employeeId("김민수"), request);
        assertThat(cafeteriaSupportAssignmentRepository.findById(source).orElseThrow().getEmployeeId())
                .isEqualTo(employeeId("김민수"));
        assertThat(cafeteriaSupportAssignmentRepository.findById(target).orElseThrow().getEmployeeId())
                .isEqualTo(employeeId("홍길동"));
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isZero();
        assertThat(sharingShopWorkers(TODAY))
                .extracting(Worker::name)
                .contains("홍길동")
                .doesNotContain("김민수");
        assertThat(sharingShopWorkers(TODAY.plusDays(1)))
                .extracting(Worker::name)
                .contains("김민수")
                .doesNotContain("홍길동");
    }

    @Test
    @DisplayName("만료 요청은 수락할 수 없고 정리 시 미만료 요청과 지원표는 보존한다")
    void expiredExchangesCannotBeAcceptedAndDailyCleanupRetainsFutureRequests() {
        register("홍길동");
        register("김민수");
        supportOn(TODAY, "홍길동");
        supportOn(TODAY.plusDays(1), "김민수");
        supportOn(TODAY.plusDays(2), "홍길동");
        cafeteriaSupportExchangeService.request(
                employeeId("홍길동"),
                supportEntry(TODAY, "홍길동"),
                supportEntry(TODAY.plusDays(1), "김민수"));
        Long expired = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();
        cafeteriaSupportExchangeService.request(
                employeeId("홍길동"),
                supportEntry(TODAY.plusDays(2), "홍길동"),
                supportEntry(TODAY.plusDays(1), "김민수"));
        now("08:49:00");
        assertThatThrownBy(() -> cafeteriaSupportExchangeService.accept(employeeId("김민수"), expired))
                .hasMessageContaining("만료");
        assertThat(cafeteriaSupportExchangeService.getExchangePage(employeeId("김민수"), null).incoming())
                .hasSize(1);
        new CafeteriaSupportExchangeCleanupScheduler(cafeteriaSupportExchangeService).clean();
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isEqualTo(1);
        assertThat(cafeteriaSupportAssignmentRepository.count()).isEqualTo(3);
    }

    @Test
    @DisplayName("관리자 표 수정은 관련 요청을 무효화하며 동시 수락은 한 번만 처리한다")
    void adminRosterEditsInvalidateRelatedRequestsAndConcurrentAcceptsOnlySucceedOnce()
            throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "홍길동");
        supportOn(TODAY.plusDays(1), "김민수");
        Long source = supportEntry(TODAY, "홍길동"),
                target = supportEntry(TODAY.plusDays(1), "김민수");
        cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target);
        supportOn(TODAY, "이서연");
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isZero();
        source = supportEntry(TODAY, "이서연");
        cafeteriaSupportExchangeService.request(employeeId("이서연"), source, target);
        Long request = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            List<Future<Boolean>> results =
                    pool.invokeAll(
                            List.<Callable<Boolean>>of(
                                    () -> {
                                        try {
                                            cafeteriaSupportExchangeService.accept(
                                                    employeeId("김민수"), request);
                                            return true;
                                        } catch (BusinessException e) {
                                            return false;
                                        }
                                    },
                                    () -> {
                                        try {
                                            cafeteriaSupportExchangeService.accept(
                                                    employeeId("김민수"), request);
                                            return true;
                                        } catch (BusinessException e) {
                                            return false;
                                        }
                                    }));
            int successes = 0;
            for (Future<Boolean> result : results) if (result.get()) successes++;
            assertThat(successes).isEqualTo(1);
        }
        assertThat(cafeteriaSupportAssignmentRepository.count()).isEqualTo(2);
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isZero();
    }

    @Test
    @DisplayName("수락할 때 새 휴가·다른 지원 충돌을 다시 검사하고 상대는 거절할 수 있다")
    void exchangeAcceptanceRechecksNewLeaveAndOtherSupportConflictsAndCanBeRejected() {
        register("홍길동");
        register("김민수");
        supportOn(TODAY, "홍길동");
        supportOn(TODAY.plusDays(1), "김민수");
        Long source = supportEntry(TODAY, "홍길동"),
                target = supportEntry(TODAY.plusDays(1), "김민수");
        cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target);
        Long request = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();
        leaveRequestService.save(employeeId("김민수"), TODAY, Attendance.VACATION);
        assertThatThrownBy(() -> cafeteriaSupportExchangeService.accept(employeeId("김민수"), request))
                .hasMessageContaining("휴가");
        assertThat(cafeteriaSupportAssignmentRepository.findById(source).orElseThrow().getEmployeeId())
                .isEqualTo(employeeId("홍길동"));
        leaveRequestService.save(employeeId("김민수"), TODAY, Attendance.WORK);
        supportOn(TODAY, "홍길동", "김민수");
        assertThatThrownBy(() -> cafeteriaSupportExchangeService.accept(employeeId("김민수"), request))
                .hasMessageContaining("다른 지원");
        cafeteriaSupportExchangeService.dismiss(employeeId("김민수"), request);
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isZero();
    }

    @Test
    @DisplayName("두 직원 모두 맡을 수 있는 날짜만 교환 후보로 보여준다")
    void exchangeChoicesOnlyShowDatesBothEmployeesCanActuallyTake() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "홍길동", "이서연");
        supportOn(TODAY.plusDays(1), "김민수", "이서연");
        CafeteriaSupportExchangeService.ExchangePage page =
                cafeteriaSupportExchangeService.getExchangePage(employeeId("홍길동"), null);
        assertThat(page.candidates())
                .extracting(CafeteriaSupportExchangeService.Slot::name)
                .containsExactly("김민수");
        Long source = supportEntry(TODAY, "홍길동"),
                target = supportEntry(TODAY.plusDays(1), "김민수");
        mockMvc.perform(get("/cafeteria-support/exchange").with(testUser("홍길동", "STAFF"))
                        .param("sourceId", source.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceId").value(source))
                .andExpect(jsonPath("$.candidates[*].name").value(org.hamcrest.Matchers.contains("김민수")))
                .andExpect(jsonPath("$.candidates[0].date").value("2026-11-05"));
        for (Attendance attendance :
                List.of(Attendance.MORNING_HALF_DAY, Attendance.AFTERNOON_HALF_DAY)) {
            leaveRequestService.save(employeeId("김민수"), TODAY, attendance);
            assertThat(cafeteriaSupportExchangeService.getExchangePage(employeeId("홍길동"), null).candidates())
                    .isEmpty();
            assertThatThrownBy(
                            () -> cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target))
                    .hasMessageContaining("휴가");
        }
        assertThat(cafeteriaSupportExchangeRequestRepository.count()).isZero();
    }

    @Test
    @DisplayName("휴일로 지정하면 지원표와 교환에서 빠지고 휴일을 풀면 다시 나온다")
    void holidaysHideSupportFromScheduleAndExchangeUntilRemoved() throws Exception {
        register("홍길동");
        register("김민수");
        LocalDate holiday = TODAY.plusDays(1);
        supportOn(TODAY, "홍길동");
        supportOn(holiday, "김민수");
        Long source = supportEntry(TODAY, "홍길동");
        Long target = supportEntry(holiday, "김민수");
        cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target);
        Long request = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();

        holidayService.addHoliday(holiday, "크리스마스");

        mockMvc.perform(get("/cafeteria-support/schedule").param("month", "2026-11").with(testUser("김민수", "STAFF")))
                .andExpect(jsonPath("$.weeks[*].days[*].date").value(org.hamcrest.Matchers.contains(TODAY.toString())))
                .andExpect(jsonPath("$.holidays[0].date").value(holiday.toString()))
                .andExpect(jsonPath("$.holidays[0].name").value("크리스마스"));
        mockMvc.perform(get("/admin/cafeteria-support").param("month", "2026-11").with(testUser("admin", "ADMIN")))
                .andExpect(jsonPath("$.days[4].working").value(false))
                .andExpect(jsonPath("$.days[4].selected").isEmpty());
        CafeteriaSupportExchangeService.ExchangePage recipientPage = cafeteriaSupportExchangeService.getExchangePage(employeeId("김민수"), null);
        assertThat(recipientPage.mine()).isEmpty();
        assertThat(recipientPage.incoming()).isEmpty();
        assertThat(cafeteriaSupportExchangeService.getExchangePage(employeeId("홍길동"), null).candidates()).isEmpty();
        assertThatThrownBy(() -> cafeteriaSupportExchangeService.accept(employeeId("김민수"), request)).hasMessageContaining("휴일");

        holidayService.removeHoliday(holiday);

        CafeteriaSupportExchangeService.ExchangePage restoredPage = cafeteriaSupportExchangeService.getExchangePage(employeeId("김민수"), null);
        assertThat(restoredPage.mine()).hasSize(1);
        assertThat(restoredPage.incoming()).hasSize(1);
    }

    @Test
    @DisplayName("지원 교환 화면은 오늘부터 달력 기준 3개월 뒤까지 조회한다")
    void exchangePageIncludesOnlyThreeCalendarMonths() {
        register("홍길동");
        register("김민수");
        LocalDate today = LocalDate.of(2027, 2, 4);
        LocalDate lastDay = LocalDate.of(2027, 5, 4);
        testClock.set(today.atTime(8, 30));
        supportOn(today, "홍길동");
        supportOn(lastDay, "김민수");
        supportOn(lastDay.plusDays(1), "홍길동", "김민수");

        CafeteriaSupportExchangeService.ExchangePage page = cafeteriaSupportExchangeService.getExchangePage(employeeId("홍길동"), null);

        assertThat(page.mine()).extracting(CafeteriaSupportExchangeService.Slot::date).containsExactly(today);
        assertThat(page.candidates()).extracting(CafeteriaSupportExchangeService.Slot::date).containsExactly(lastDay);
    }

    @Test
    @DisplayName("식당 외 직군은 가입할 때 식당지원에 자동 가입하고 나눔가게 미가입이어도 지원일을 맞교환한다")
    void cafeteriaSupportDoesNotRequireSharingShopMembership() throws Exception {
        rosterService.registerEmployee("홍길동", "staff-password", "THIRD_FLOOR");
        rosterService.registerEmployee("김민수", "staff-password", "DEVELOPMENT_SUPPORT");
        registerRestaurant("강수진");
        LocalDate tomorrow = TODAY.plusDays(1);
        assertThat(activityRegistrationRepository.findEmployeeIdsByActivityCode(Activity.CAFETERIA_SUPPORT))
                .containsExactlyInAnyOrder(employeeId("홍길동"), employeeId("김민수"));
        assertThat(activityRegistrationRepository.findEmployeeIdsByActivityCode(Activity.SHARING_SHOP)).isEmpty();

        String adminRoster = mockMvc.perform(get("/admin/cafeteria-support").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(adminRoster).contains("홍길동", "김민수").doesNotContain("강수진");

        mockMvc.perform(supportRosterRequest(new java.util.LinkedHashMap<>(Map.of(TODAY, List.of(employeeId("홍길동")), tomorrow, List.of(employeeId("김민수")))))
                        .with(testUser("admin", "ADMIN")).with(csrf()))
                .andExpect(status().isOk());

        Long source = supportEntry(TODAY, "홍길동");
        Long target = supportEntry(tomorrow, "김민수");
        cafeteriaSupportExchangeService.request(employeeId("홍길동"), source, target);
        Long requestId = cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId();
        cafeteriaSupportExchangeService.accept(employeeId("김민수"), requestId);

        assertThat(supportEntry(TODAY, "김민수")).isEqualTo(source);
        assertThat(supportEntry(tomorrow, "홍길동")).isEqualTo(target);
    }

    @Test
    @DisplayName("직원과 관리자는 일반 화면에서 식당지원표를 조회하고 직원은 맞교환 화면으로 이동할 수 있다")
    void staffAndAdministratorsCanReadTheMonthlyCafeteriaSchedule() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "홍길동", "김민수");
        supportOn(LocalDate.of(2026, 12, 1), "이서연");


        mockMvc.perform(get("/cafeteria-support/schedule").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month").value("2026-11"))
                .andExpect(jsonPath("$.today").value("2026-11-04"))
                .andExpect(jsonPath("$.weeks[*].days[?(@.date == '2026-11-04')].people[*].name")
                        .value(org.hamcrest.Matchers.containsInAnyOrder("홍길동", "김민수")))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("이서연"))));
        mockMvc.perform(get("/cafeteria-support/schedule").param("month", "2026-12").with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.weeks[*].days[*].people[*].name").value(org.hamcrest.Matchers.contains("이서연")));

        mockMvc.perform(get("/admin/cafeteria-support").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.today").value("2026-11-04"));


        mockMvc.perform(get("/cafeteria-support/schedule").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month").value("2026-11"));
        mockMvc.perform(get("/cafeteria-support/exchange").with(testUser("admin", "ADMIN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/cafeteria-support/schedule")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("월별 지원표는 한 번에 저장·롤백하고 관리자와 직원 접근 권한을 구분한다")
    void monthlySupportSaveIsTransactionalAndSupportPagesAreRoleProtected() throws Exception {
        register("홍길동");
        register("김민수");
        LinkedHashMap<LocalDate, List<Long>> changes = new LinkedHashMap<LocalDate, List<Long>>();
        leaveRequestService.save(employeeId("홍길동"), TODAY.plusDays(1), Attendance.VACATION);
        changes.put(TODAY, List.of(employeeId("홍길동")));
        changes.put(TODAY.plusDays(1), List.of(employeeId("홍길동"), employeeId("김민수")));
        assertThatThrownBy(
                        () ->
                                cafeteriaSupportScheduleService.saveMonth(
                                        YearMonth.from(TODAY), changes))
                .hasMessageContaining("휴가");
        assertThat(cafeteriaSupportAssignmentRepository.count()).isZero();
        mockMvc.perform(
                        supportRosterRequest(new java.util.LinkedHashMap<>(Map.of(
                                TODAY, List.of(employeeId("홍길동")),
                                TODAY.plusDays(1), List.of(employeeId("김민수")))))
                                .with(testUser("admin", "ADMIN"))
                                .with(csrf()))
                .andExpect(status().isOk());
        assertThat(cafeteriaSupportAssignmentRepository.count()).isEqualTo(2);
        mockMvc.perform(get("/admin/cafeteria-support").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/cafeteria-support").with(testUser("admin", "ADMIN"))).andExpect(status().isOk());
        mockMvc.perform(put("/admin/cafeteria-support/2026-11").with(testUser("admin", "ADMIN")).with(csrf())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"days\": [{\"date\": \"2026-13-40\", \"employeeIds\": []}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/admin/cafeteria-support/2026-11").with(testUser("admin", "ADMIN")).with(csrf())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"days\": [{\"date\": \"" + TODAY + "\", \"employeeIds\": [\"not-a-number\"]}]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/cafeteria-support/exchange").with(testUser("洪", "ADMIN")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/cafeteria-support/exchange").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mine").isArray());
        mockMvc.perform(
                        post("/cafeteria-support/exchange-requests")
                                .with(testUser("홍길동", "STAFF"))
                                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                                .content("{\"sourceId\": 1, \"targetId\": 2}"))
                .andExpect(status().isForbidden());
    }
}
