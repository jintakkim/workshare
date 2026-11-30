package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.activity.ParticipationDeniedException;
import com.jangbokhuman.workshare.activity.sharingshop.Preference;
import com.jangbokhuman.workshare.employee.WorkGroupType;
import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.employee.Employee;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.http.MediaType;
import java.util.List;

@DisplayName("직원별 나눔가게 시간대 선호도")
class SharingShopTimePreferenceFeatureTest extends BusinessFeatureTestSupport {
    @Test
    @DisplayName("나눔가게에 가입하지 않은 직원은 시간대 선호도를 고를 수 없다")
    void hidesTimePreferenceFromStaffOutsideTheSharingShop() throws Exception {
        register("홍길동");
        registerRestaurant("김민수");

        mockMvc.perform(get("/api/sharing-shop/time-preference").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timePreference").value("ANY"))
                .andExpect(jsonPath("$.canChange").value(true));

        mockMvc.perform(get("/api/sharing-shop/time-preference").with(testUser("김민수", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canChange").value(false));
        mockMvc.perform(put("/api/sharing-shop/time-preference")
                        .with(testUser("김민수", "STAFF"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"timePreference\": \"MORNING\"}"))
                .andExpect(status().isForbidden());
        assertThat(sharingShopTimePreferenceRepository.count()).isZero();
    }

    @Test
    @DisplayName("시간대 선호도는 날짜가 바뀌어도 유지되며 변경 후 다음 추첨에 반영하고 확정 배정은 유지한다")
    void employeeTimePreferencePersistsAcrossDaysAndOnlyAffectsFutureDraws() {
        register("홍길동");
        register("김민수");
        register("이서연");
        Long employeeId = employeeId("홍길동");
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.ANY);
        sharingShopTimePreferenceService.save(employeeId, Preference.EVENING);
        Long preferenceId =
                sharingShopTimePreferenceRepository
                        .findByEmployeeId(employeeId)
                        .orElseThrow()
                        .getId();
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> confirmed =
                sharingShopTasks(TODAY);
        assertThat(task(confirmed, "EVENING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::employeeId)
                .contains(employeeId);
        assertThat(task(confirmed, "MORNING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::employeeId)
                .doesNotContain(employeeId);

        now("09:00");
        sharingShopTimePreferenceService.save(employeeId, Preference.MORNING);
        assertThat(sharingShopTimePreferenceRepository.count()).isEqualTo(1);
        assertThat(
                        sharingShopTimePreferenceRepository
                                .findByEmployeeId(employeeId)
                                .orElseThrow()
                                .getId())
                .isEqualTo(preferenceId);
        assertThat(sharingShopTasks(TODAY)).isEqualTo(confirmed);

        LocalDate tomorrow = TODAY.plusDays(1);
        testClock.set(tomorrow.atTime(8, 50));
        dailyAllocationService.allocateTodayIfDue();
        assertThat(
                        task(sharingShopTasks(tomorrow), "MORNING")
                                .assignees())
                .extracting(SharingShopTaskReader.AssigneeView::employeeId)
                .contains(employeeId);
        assertThat(task(sharingShopTasks(tomorrow), "EVENING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::employeeId)
                .doesNotContain(employeeId);
    }

    @Test
    @DisplayName("휴일·주말·당일 식당지원 여부와 관계없이 직원의 나눔가게 시간대 선호도를 저장한다")
    void timePreferenceIsIndependentOfDailyHolidaysAndRestaurantSupport() {
        register("홍길동");
        Long employeeId = employeeId("홍길동");
        requireCafeteriaWorkers(1);
        supportOn(TODAY, "홍길동");
        holidayService.addHoliday(TODAY, "복지관 휴무");
        now("09:00");
        sharingShopTimePreferenceService.save(employeeId, Preference.MORNING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.MORNING);

        testClock.set(LocalDate.of(2026, 11, 7).atTime(9, 0));
        sharingShopTimePreferenceService.save(employeeId, Preference.EVENING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.EVENING);
        assertThat(sharingShopTimePreferenceRepository.count()).isEqualTo(1);
    }

    @Test
    @DisplayName("근무 시작 전에도 나눔가게 담당 명부에 등록되면 선호도를 변경하며 당일 배정에서는 제외한다")
    void registeredFutureEmployeeCanChangeTimePreferenceWithoutBecomingADailyParticipant() {
        Employee employee =
                employeeRepository.save(
                        new Employee(
                                "홍길동",
                                "unused-password-hash",
                                TODAY.plusDays(5),
                                WorkGroupType.GENERAL));
        Long employeeId = employee.getId();
        assertThat(
                        sharingShopTimePreferenceService
                                .getTimePreferenceSettings(employeeId)
                                .canChange())
                .isFalse();
        assertThatThrownBy(
                        () -> sharingShopTimePreferenceService.save(employeeId, Preference.MORNING))
                .isInstanceOf(ParticipationDeniedException.class);
        assertThat(sharingShopTimePreferenceRepository.count()).isZero();

        registerForActivity(Activity.SHARING_SHOP, "홍길동");
        assertThat(
                        sharingShopTimePreferenceService
                                .getTimePreferenceSettings(employeeId)
                                .canChange())
                .isTrue();
        sharingShopTimePreferenceService.save(employeeId, Preference.MORNING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.MORNING);
        assertThat(canJoinSharingShop(employeeId, TODAY)).isFalse();
        assertThat(sharingShopWorkers(TODAY)).isEmpty();

        now("09:00");
        sharingShopTimePreferenceService.save(employeeId, Preference.EVENING);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.EVENING);
        assertThat(canJoinSharingShop(employeeId, TODAY)).isFalse();
    }

    @Test
    @DisplayName("내일부터 제외되는 담당 직원은 오늘까지 선호도를 변경하고 비활성 시작일부터 거절한다")
    void timePreferenceChangesAreDeniedStartingOnInactiveFromRatherThanRosterEffectiveDate() {
        register("홍길동");
        Long employeeId = employeeId("홍길동");
        Employee employee = employeeRepository.findById(employeeId).orElseThrow();
        employee.retire(TODAY.plusDays(1));
        employeeRepository.save(employee);

        now("08:48:59");
        assertThat(
                        sharingShopTimePreferenceService
                                .getTimePreferenceSettings(employeeId)
                                .canChange())
                .isTrue();
        sharingShopTimePreferenceService.save(employeeId, Preference.MORNING);

        now("09:00");
        assertThat(
                        sharingShopTimePreferenceService
                                .getTimePreferenceSettings(employeeId)
                                .canChange())
                .isTrue();
        sharingShopTimePreferenceService.save(employeeId, Preference.EVENING);

        testClock.set(TODAY.plusDays(1).atTime(8, 30));
        assertThat(
                        sharingShopTimePreferenceService
                                .getTimePreferenceSettings(employeeId)
                                .canChange())
                .isFalse();
        assertThatThrownBy(() -> sharingShopTimePreferenceService.save(employeeId, Preference.ANY))
                .isInstanceOf(ParticipationDeniedException.class);
        assertThat(sharingShopTimePreferenceService.getTimePreference(employeeId))
                .isEqualTo(Preference.EVENING);
    }
}
