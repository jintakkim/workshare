package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.attendance.Attendance;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.util.List;

@DisplayName("관리자의 나눔가게 배정 수정")
class SharingShopShiftChangeFeatureTest extends BusinessFeatureTestSupport {
    @Test
    @DisplayName("관리자는 공개된 오늘 배정의 오전·오후 담당자를 바꾸고, 인원 수와 경고를 바뀐 배정으로 다시 정한다")
    void administratorReplacesTodaysShifts() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();

        mockMvc.perform(get("/admin/sharing-shop/days/" + TODAY).with(testUser("관리자", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editable").value(true))
                .andExpect(jsonPath("$.candidates.length()").value(4));

        now("10:00");
        mockMvc.perform(shiftRequest(TODAY, List.of("홍길동", "김민수", "이서연"), List.of("박지훈")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.morning.length()").value(3))
                .andExpect(jsonPath("$.evening.length()").value(1));

        List<SharingShopTaskReader.TaskView> tasks = sharingShopTasks(TODAY);
        assertThat(task(tasks, "MORNING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::name)
                .containsExactly("김민수", "이서연", "홍길동");
        assertThat(task(tasks, "MORNING").requiredWorkers()).isEqualTo(3);
        assertThat(task(tasks, "EVENING").assignees())
                .extracting(SharingShopTaskReader.AssigneeView::name)
                .containsExactly("박지훈");
        assertThat(task(tasks, "EVENING").warnings()).contains("오후 업무 인원 부족: 한 명만 배정되었습니다.");
        assertThat(task(tasks, "MORNING").warnings()).doesNotContain("오전 업무 인원 부족: 한 명만 배정되었습니다.");

        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.morningSlots").value(3))
                .andExpect(jsonPath("$.eveningSlots").value(1))
                .andExpect(jsonPath("$.warnings").value(hasItem("오후 업무 인원 부족: 한 명만 배정되었습니다.")));
    }

    @Test
    @DisplayName("반차로 빠진 담당자를 다른 사람으로 바꾸면 늦은 휴가 경고가 사라진다")
    void replacingAnAssigneeOnLeaveClearsTheWarning() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> tasks = sharingShopTasks(TODAY);
        String morningName = task(tasks, "MORNING").assignees().getFirst().name();
        List<String> evening = task(tasks, "EVENING").assignees().stream().map(SharingShopTaskReader.AssigneeView::name).toList();
        List<String> morning = task(tasks, "MORNING").assignees().stream().map(SharingShopTaskReader.AssigneeView::name).toList();
        String spare = evening.stream().filter(name -> !morning.contains(name)).findFirst().orElseThrow();

        String lateLeaveWarning = "오전 담당 " + morningName + " 님이 오전 반차예요. 대신할 사람을 정해주세요.";
        now("09:30");
        leaveRequestService.save(employeeId(morningName), TODAY, Attendance.MORNING_HALF_DAY);
        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser(spare, "STAFF")))
                .andExpect(jsonPath("$.warnings").value(hasItem(lateLeaveWarning)));

        List<String> newMorning = morning.stream().map(name -> name.equals(morningName) ? spare : name).toList();
        mockMvc.perform(shiftRequest(TODAY, newMorning, evening))
                .andExpect(status().isOk());
        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser(spare, "STAFF")))
                .andExpect(jsonPath("$.warnings").value(not(hasItem(lateLeaveWarning))));
    }

    @Test
    @DisplayName("공개 전, 오늘이 아닌 날, 근무하지 않는 시간대, 다른 업무로 빠진 직원, 한 시간대 중복은 거절하고 배정을 그대로 둔다")
    void rejectsChangesOutsideTheRules() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        leaveRequestService.save(employeeId("박지훈"), TODAY, Attendance.MORNING_HALF_DAY);
        supportOn(TODAY, "이서연");

        now("08:49:30");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> before = sharingShopTasks(TODAY);
        mockMvc.perform(shiftRequest(TODAY, List.of("홍길동"), List.of("김민수")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("배정 결과가 공개된 뒤에 바꿀 수 있어요."));

        now("09:00");
        mockMvc.perform(shiftRequest(TODAY.minusDays(1), List.of("홍길동"), List.of("김민수")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("오늘 배정만 바꿀 수 있어요."));
        mockMvc.perform(shiftRequest(TODAY, List.of("박지훈"), List.of("김민수")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("박지훈 님은 오늘 오전에 근무하지 않아요(오전 반차)."));
        mockMvc.perform(shiftRequest(TODAY, List.of("홍길동"), List.of("이서연")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("이서연 님은 오늘 식당지원 때문에 넣을 수 없어요."));
        mockMvc.perform(shiftRequest(TODAY, List.of("홍길동", "홍길동"), List.of("김민수")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(shiftRequest(TODAY, List.of("홍길동"), List.of("김민수"), "홍길동", "STAFF"))
                .andExpect(status().isForbidden());

        assertThat(sharingShopTasks(TODAY)).isEqualTo(before);
    }

    private MockHttpServletRequestBuilder shiftRequest(LocalDate date, List<String> morning, List<String> evening) {
        return shiftRequest(date, morning, evening, "관리자", "ADMIN");
    }

    private MockHttpServletRequestBuilder shiftRequest(LocalDate date, List<String> morning, List<String> evening, String user, String role) {
        return put("/admin/sharing-shop/days/" + date)
                .with(testUser(user, role))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"morning\": " + toIds(morning) + ", \"evening\": " + toIds(evening) + "}");
    }

    private List<Long> toIds(List<String> names) {
        return names.stream().map(this::employeeId).toList();
    }
}
