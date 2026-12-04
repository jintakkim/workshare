package com.jangbokhuman.workshare.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.attendance.DayAttendance;
import com.jangbokhuman.workshare.attendance.LeaveHistoryService;
import com.jangbokhuman.workshare.employee.EmployeeProfileService;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@DisplayName("시간 연차와 휴가 한도")
class HourlyLeaveFeatureTest extends BusinessFeatureTestSupport {
    @Autowired LeaveHistoryService leaveHistoryService;
    @Autowired EmployeeProfileService employeeProfileService;

    @Test
    @DisplayName("시간 연차는 1시간 단위로 저장하고, 내 일정에 시각과 함께 보인다")
    void savesHourlyLeaveWithItsHours() throws Exception {
        register("홍길동");
        LocalDate date = TODAY.plusDays(1);

        mockMvc.perform(hourlyRequest(date, "10:00", "12:00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.day.attendance").value("HOURLY_LEAVE"))
                .andExpect(jsonPath("$.day.leaveStart").value("10:00:00"))
                .andExpect(jsonPath("$.day.leaveEnd").value("12:00:00"));
        mockMvc.perform(hourlyRequest(date, "10:30", "12:00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("시간 연차는 1시간 단위로 골라주세요."));
        mockMvc.perform(hourlyRequest(date, null, null))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("시간 연차는 시작·끝 시각을 골라주세요."));

        leaveRequestService.save(employeeId("홍길동"), date, Attendance.VACATION);
        assertThat(leaveRequestRepository.findByEmployeeIdAndWorkDate(employeeId("홍길동"), date).orElseThrow().getLeaveStart()).isNull();
    }

    @Test
    @DisplayName("나눔가게는 09:00·16:00 시작 시각에 시간 연차 중인 사람만 그 시간대에서 뺀다")
    void sharingShopOnlyExcludesHourlyLeaveCoveringTheShiftStart() {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        saveHourly("홍길동", "09:00", "10:00");
        saveHourly("김민수", "11:00", "13:00");
        saveHourly("이서연", "15:00", "17:00");

        List<Worker> workers = sharingShopWorkers(TODAY);
        assertThat(workers).filteredOn(worker -> worker.name().equals("김민수")).singleElement()
                .satisfies(worker -> assertThat(worker.attendance().isAbsent()).isFalse());

        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> tasks = sharingShopTasks(TODAY);
        assertThat(task(tasks, "MORNING").assignees()).extracting(SharingShopTaskReader.AssigneeView::name)
                .doesNotContain("홍길동");
        assertThat(task(tasks, "EVENING").assignees()).extracting(SharingShopTaskReader.AssigneeView::name)
                .doesNotContain("이서연");
        assertThat(tasks.stream().flatMap(task -> task.assignees().stream()))
                .extracting(SharingShopTaskReader.AssigneeView::name)
                .contains("홍길동", "김민수", "이서연", "박지훈");
    }

    @Test
    @DisplayName("배정 뒤 오후 담당자가 16:00에 걸친 시간 연차를 넣으면 경고하고, 걸치지 않으면 경고하지 않는다")
    void lateHourlyLeaveWarnsOnlyWhenItCoversTheShiftStart() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        List<SharingShopTaskReader.TaskView> tasks = sharingShopTasks(TODAY);
        List<String> morning = task(tasks, "MORNING").assignees().stream().map(SharingShopTaskReader.AssigneeView::name).toList();
        String evening = task(tasks, "EVENING").assignees().stream()
                .map(SharingShopTaskReader.AssigneeView::name)
                .filter(name -> !morning.contains(name))
                .findFirst()
                .orElseThrow();
        String other = morning.stream().filter(name -> !name.equals(evening)).findFirst().orElseThrow();

        now("10:00");
        saveHourly(evening, "15:00", "17:00");
        saveHourly(other, "10:00", "11:00");
        mockMvc.perform(get("/sharing-shop/days/" + TODAY).with(testUser(evening, "STAFF")))
                .andExpect(jsonPath("$.warnings").value(org.hamcrest.Matchers.hasItem(
                        "오후 담당 " + evening + " 님이 시간 연차 15:00~17:00예요. 대신할 사람을 정해주세요."
                )))
                .andExpect(jsonPath("$.warnings").value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem(
                        org.hamcrest.Matchers.containsString(other + " 님이")
                ))))
                .andExpect(jsonPath("$.morningStart").value("09:00"))
                .andExpect(jsonPath("$.eveningStart").value("16:00"));
    }

    @Test
    @DisplayName("식당지원일에 오전(09:00~14:00)에 걸친 시간 연차만 겹친다고 알린다")
    void hourlyLeaveClashesWithCafeteriaSupportOnlyInTheMorning() throws Exception {
        register("홍길동");
        LocalDate date = TODAY.plusDays(1);
        supportOn(date, "홍길동");

        mockMvc.perform(hourlyRequest(date, "15:00", "16:00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warning").doesNotExist());
        mockMvc.perform(hourlyRequest(date, "13:00", "14:00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warning").value(org.hamcrest.Matchers.containsString("식당지원")));
    }

    @Test
    @DisplayName("연가는 1년차 15일·2년차 13일, 병가는 복무 기간 전체 30일을 한도로 보고 넘으면 표시한다")
    void leaveHistoryComparesUseWithTheAllowances() {
        register("홍길동");
        Long id = employeeId("홍길동");
        employeeProfileService.changeServicePeriod(id, LocalDate.of(2025, 10, 1), null);
        LocalDate date = LocalDate.of(2026, 9, 1);
        int saved = 0;
        while (saved < 16) {
            if (date.getDayOfWeek().getValue() <= 5) {
                leaveRequestService.save(id, date, Attendance.VACATION);
                saved++;
            }
            date = date.plusDays(1);
        }
        leaveRequestService.save(id, LocalDate.of(2026, 10, 1), DayAttendance.create(Attendance.HOURLY_LEAVE, LocalTime.of(10, 0), LocalTime.of(12, 0)));
        leaveRequestService.save(id, LocalDate.of(2026, 10, 2), Attendance.SICK_LEAVE);

        LeaveHistoryService.LeaveHistory history = leaveHistoryService.getHistory(id);

        assertThat(history.allowances())
                .extracting(allowance -> allowance.label() + " " + allowance.usedDays() + "/" + allowance.limitDays() + " " + allowance.exceeded())
                .containsExactly("1년차 연가 16.0/15 true", "2년차 연가 0.25/13 false", "병가 1.0/30 false");
        assertThat(history.annualLeaveDays()).isEqualTo(16.25);
    }

    private void saveHourly(String name, String start, String end) {
        leaveRequestService.save(employeeId(name), TODAY, DayAttendance.create(Attendance.HOURLY_LEAVE, LocalTime.parse(start), LocalTime.parse(end)));
    }

    private MockHttpServletRequestBuilder hourlyRequest(LocalDate date, String start, String end) {
        String times = start == null ? "" : ", \"leaveStart\": \"" + start + "\", \"leaveEnd\": \"" + end + "\"";
        return put("/schedule/days/" + date)
                .with(testUser("홍길동", "STAFF"))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendance\": \"HOURLY_LEAVE\"" + times + "}");
    }
}
