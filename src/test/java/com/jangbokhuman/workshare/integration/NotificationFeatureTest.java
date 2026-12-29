package com.jangbokhuman.workshare.integration;

import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportDayAnnouncer;
import com.jangbokhuman.workshare.activity.facility.FacilityChoreService;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopShiftAnnouncer;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.calendar.Holiday;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.employee.ProfileMessageService;
import com.jangbokhuman.workshare.notification.PushMessage;
import com.jangbokhuman.workshare.notification.PushSubscription;
import com.jangbokhuman.workshare.notification.PushSubscriptionService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.math.BigInteger;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import java.util.stream.Collectors;

@DisplayName("업무 알림")
class NotificationFeatureTest extends BusinessFeatureTestSupport {
    private static final long WAIT_MILLIS = 3000;

    @Autowired PushSubscriptionService pushSubscriptionService;
    @Autowired FacilityChoreService facilityChoreService;
    @Autowired SharingShopShiftAnnouncer sharingShopShiftAnnouncer;
    @Autowired CafeteriaSupportDayAnnouncer cafeteriaSupportDayAnnouncer;
    @Autowired ProfileMessageService profileMessageService;

    @BeforeEach
    void acceptEveryPush() {
        clearInvocations(pushSender);
        when(pushSender.send(any(), any())).thenReturn(true);
    }

    @Test
    @DisplayName("기계실 업무는 정한 시각 5분 뒤부터 완료 전까지 휴가가 아닌 기계실 직원에게만 알리고, 식당지원을 맡은 기계실 직원도 포함한다")
    void overdueFacilityChoresRemindOnlyFacilityStaffAtWork() throws Exception {
        registerFacility("홍길동", "김민수", "이서연", "최유진");
        register("박지훈");
        leaveRequestService.save(employeeId("김민수"), TODAY, Attendance.VACATION);
        leaveRequestService.save(employeeId("이서연"), TODAY, Attendance.MORNING_HALF_DAY);
        supportOn(TODAY, "최유진");
        subscribe("홍길동", "김민수", "이서연", "최유진", "박지훈");

        now("09:04");
        facilityChoreService.remindOverdueChores();
        now("09:05");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(6)).extracting(Sent::name).containsOnly("홍길동", "최유진");
        assertThat(sentMessages()).extracting(sent -> sent.name() + " " + sent.message().body())
                .containsExactlyInAnyOrder(
                        "홍길동 보일러 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                        "홍길동 2층 영상 틀기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                        "홍길동 지하 환풍기 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                        "최유진 보일러 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                        "최유진 2층 영상 틀기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                        "최유진 지하 환풍기 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요."
                );

        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("박지훈", "STAFF")).with(csrf()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("오늘 기계실에 있는 기계실 직원만 완료할 수 있어요."));
        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("이서연", "STAFF")).with(csrf()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("오늘 기계실에 있는 기계실 직원만 완료할 수 있어요."));
        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chores[?(@.code == 'BOILER_ON')].completedBy").value("홍길동"));
        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("홍길동 님이 09:05에 이미 완료했어요."));

        acceptEveryPush();
        now("09:10");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(4)).extracting(sent -> sent.message().body()).containsOnly(
                "2층 영상 틀기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                "지하 환풍기 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요."
        );

        acceptEveryPush();
        mockMvc.perform(post("/facility-chores/SECOND_FLOOR_VIDEO/completions").with(testUser("최유진", "STAFF")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chores[?(@.code == 'SECOND_FLOOR_VIDEO')].completedBy").value("최유진"));
        mockMvc.perform(post("/facility-chores/BASEMENT_FAN_ON/completions").with(testUser("최유진", "STAFF")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chores[?(@.code == 'BASEMENT_FAN_ON')].completedBy").value("최유진"));
        now("15:35");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(3)).extracting(sent -> sent.name() + " " + sent.message().body()).containsExactlyInAnyOrder(
                "홍길동 보일러 끄기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                "이서연 보일러 끄기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                "최유진 보일러 끄기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요."
        );

        testClock.set(TODAY.plusDays(1).atTime(8, 0));
        mockMvc.perform(get("/facility-chores").with(testUser("박지훈", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.history[0].entries[?(@.label == '보일러 켜기')].completedTime").value("09:05"))
                .andExpect(jsonPath("$.history[0].entries[?(@.label == '보일러 켜기')].completedBy").value("홍길동"))
                .andExpect(jsonPath("$.chores[*].completable").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(false))));
    }

    @Test
    @DisplayName("보일러 켜기·2층 영상 틀기·지하 환풍기 켜기는 08:30부터, 보일러 끄기는 15:00부터 완료할 수 있다")
    void facilityChoresOpenAtTheirTime() throws Exception {
        registerFacility("홍길동");

        now("08:29");
        mockMvc.perform(get("/facility-chores").with(testUser("홍길동", "STAFF")))
                .andExpect(jsonPath("$.chores[?(@.code == 'BOILER_ON')].openTime").value("08:30:00"))
                .andExpect(jsonPath("$.chores[*].onDuty").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(true))))
                .andExpect(jsonPath("$.chores[*].completable").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(false))));
        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("보일러 켜기는 08:30부터 완료할 수 있어요."));

        now("08:30");
        mockMvc.perform(post("/facility-chores/BOILER_ON/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/facility-chores/SECOND_FLOOR_VIDEO/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/facility-chores/BASEMENT_FAN_ON/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/facility-chores/BOILER_OFF/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value("보일러 끄기는 15:00부터 완료할 수 있어요."));

        now("15:00");
        mockMvc.perform(post("/facility-chores/BOILER_OFF/completions").with(testUser("홍길동", "STAFF")).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("기계실 업무 알림은 정한 시각 1시간 뒤까지만 보낸다")
    void facilityChoreRemindersStopAnHourAfterTheDueTime() {
        registerFacility("홍길동");
        subscribe("홍길동");

        now("10:00");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(3)).hasSize(3);

        acceptEveryPush();
        now("10:05");
        facilityChoreService.remindOverdueChores();
        now("16:35");
        facilityChoreService.remindOverdueChores();
        now("16:30");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(1)).extracting(sent -> sent.message().body())
                .containsExactly("보일러 끄기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.");
    }

    @Test
    @DisplayName("관리자가 끈 알림은 보내지 않는다")
    void disabledNotificationTypesAreNotSent() throws Exception {
        registerFacility("홍길동");
        subscribe("홍길동");
        mockMvc.perform(put("/admin/notifications/BOILER_ON_OVERDUE").with(testUser("admin", "ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code == 'BOILER_ON_OVERDUE')].enabled").value(false));
        mockMvc.perform(put("/admin/notifications/BOILER_ON_OVERDUE").with(testUser("홍길동", "STAFF")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/admin/notifications").with(testUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].label").value(org.hamcrest.Matchers.hasItems("2층 영상 틀기", "지하 환풍기 켜기")));

        now("09:05");
        facilityChoreService.remindOverdueChores();
        assertThat(waitForMessages(2)).extracting(sent -> sent.message().body()).containsExactlyInAnyOrder(
                "2층 영상 틀기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                "지하 환풍기 켜기가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요."
        );
    }

    @Test
    @DisplayName("08:50에 나눔가게 담당자에게 맡은 근무를, 08:55에 식당지원 담당자에게 지원일을 알린다")
    void morningNoticesGoToTodaysAssignees() {
        register("홍길동");
        register("김민수");
        register("이서연");
        supportOn(TODAY, "이서연");
        subscribe("홍길동", "김민수", "이서연");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();

        sharingShopShiftAnnouncer.announceToday();
        List<Sent> shopMessages = waitForMessages(2);
        assertThat(shopMessages).extracting(Sent::name).containsExactlyInAnyOrder("홍길동", "김민수");
        assertThat(shopMessages).extracting(sent -> sent.message().body()).containsOnly("오늘 나눔가게 오전(09:00)·오후(16:00) 활동에 배정되었어요.");

        acceptEveryPush();
        now("08:55");
        cafeteriaSupportDayAnnouncer.announceToday();
        assertThat(waitForMessages(1)).singleElement().satisfies(sent -> {
            assertThat(sent.name()).isEqualTo("이서연");
            assertThat(sent.message().body()).isEqualTo("오늘은 식당지원 날이에요.");
        });
    }

    @Test
    @DisplayName("나눔가게 배정 알림은 맡은 활동을, 08:59 알림은 오전 담당자에게만, 16:44 알림은 오후 담당자에게만 보낸다")
    void sharingShopRemindersGoOnlyToThatShift() {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        leaveRequestService.save(employeeId("홍길동"), TODAY, Attendance.AFTERNOON_HALF_DAY);
        leaveRequestService.save(employeeId("김민수"), TODAY, Attendance.MORNING_HALF_DAY);
        subscribe("홍길동", "김민수", "이서연", "박지훈");

        now("08:59");
        sharingShopShiftAnnouncer.remindMorningStart();
        verify(pushSender, after(500).never()).send(any(), any());

        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        Set<String> morning = assigneeNames(WorkPeriod.MORNING);
        Set<String> evening = assigneeNames(WorkPeriod.EVENING);
        assertThat(morning).contains("홍길동").doesNotContain("김민수");
        assertThat(evening).contains("김민수").doesNotContain("홍길동");

        sharingShopShiftAnnouncer.announceToday();
        Set<String> assigned = new HashSet<>(morning);
        assigned.addAll(evening);
        assertThat(waitForMessages(assigned.size())).allSatisfy(sent -> assertThat(sent.message().body()).isEqualTo(
                "오늘 나눔가게 " + describeShift(morning.contains(sent.name()), evening.contains(sent.name())) + " 활동에 배정되었어요."
        ));

        acceptEveryPush();
        now("08:59");
        sharingShopShiftAnnouncer.remindMorningStart();
        List<Sent> morningMessages = waitForMessages(morning.size());
        assertThat(morningMessages).extracting(Sent::name).containsExactlyInAnyOrderElementsOf(morning);
        assertThat(morningMessages).extracting(sent -> sent.message().body()).containsOnly("나눔가게 오전 업무 1분 전입니다.");

        acceptEveryPush();
        now("16:44");
        sharingShopShiftAnnouncer.remindEveningStart();
        List<Sent> eveningMessages = waitForMessages(evening.size());
        assertThat(eveningMessages).extracting(Sent::name).containsExactlyInAnyOrderElementsOf(evening);
        assertThat(eveningMessages).extracting(sent -> sent.message().body()).containsOnly("나눔가게 오후 업무 1분 전입니다.");
    }

    @Test
    @DisplayName("관리자가 나눔가게 배정을 바꾸면 맡은 활동이 바뀐 직원에게만 알린다")
    void shiftChangesNotifyOnlyTheEmployeesWhoseShiftsChanged() throws Exception {
        register("홍길동");
        register("김민수");
        register("이서연");
        register("박지훈");
        register("최유진");
        subscribe("홍길동", "김민수", "이서연", "박지훈", "최유진");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        Set<String> morning = assigneeNames(WorkPeriod.MORNING);
        Set<String> evening = assigneeNames(WorkPeriod.EVENING);
        String stays = morning.stream().filter(name -> !evening.contains(name)).sorted().findFirst().orElseThrow();
        String moves = evening.stream().filter(name -> !morning.contains(name)).sorted().findFirst().orElseThrow();
        Set<String> removed = new HashSet<>(morning);
        removed.addAll(evening);
        removed.removeAll(Set.of(stays, moves));

        now("10:00");
        mockMvc.perform(put("/admin/sharing-shop/days/" + TODAY)
                        .with(testUser("관리자", "ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"morning\": [" + employeeId(stays) + ", " + employeeId(moves) + "], \"evening\": [" + employeeId(moves) + "]}"))
                .andExpect(status().isOk());

        Set<String> changed = new HashSet<>(removed);
        changed.add(moves);
        List<Sent> messages = waitForMessages(changed.size());
        assertThat(messages).extracting(Sent::name).containsExactlyInAnyOrderElementsOf(changed);
        assertThat(messages).allSatisfy(sent -> assertThat(sent.message().body()).isEqualTo(sent.name().equals(moves)
                ? "오늘 나눔가게 배정이 바뀌었어요. 오전(09:00)·오후(16:00) 활동을 맡아요."
                : "오늘 나눔가게 배정에서 빠졌어요."));
    }

    @Test
    @DisplayName("근무일이 아니면 나눔가게 알림을 보내지 않는다")
    void sharingShopNoticesSkipNonWorkingDays() {
        register("홍길동");
        register("김민수");
        subscribe("홍길동", "김민수");
        now("08:50");
        dailyAllocationService.allocateTodayIfDue();
        assertThat(assigneeNames(WorkPeriod.MORNING)).isNotEmpty();
        holidayRepository.save(new Holiday(TODAY, "임시 휴무"));

        sharingShopShiftAnnouncer.announceToday();
        now("08:59");
        sharingShopShiftAnnouncer.remindMorningStart();
        now("16:44");
        sharingShopShiftAnnouncer.remindEveningStart();
        verify(pushSender, after(500).never()).send(any(), any());
    }

    @Test
    @DisplayName("식당지원 교환 요청은 받은 사람에게, 수락은 요청한 사람에게만 알린다")
    void exchangeNotificationsGoOnlyToTheOtherSide() {
        register("홍길동");
        register("김민수");
        supportOn(TODAY.plusDays(1), "홍길동");
        supportOn(TODAY.plusDays(2), "김민수");
        subscribe("홍길동", "김민수");

        cafeteriaSupportExchangeService.request(
                employeeId("홍길동"),
                supportEntry(TODAY.plusDays(1), "홍길동"),
                supportEntry(TODAY.plusDays(2), "김민수"));
        assertThat(waitForMessages(1)).singleElement().satisfies(sent -> {
            assertThat(sent.name()).isEqualTo("김민수");
            assertThat(sent.message().body()).isEqualTo("홍길동 님이 11월 6일 (금) 내 지원일과 11월 5일 (목) 지원일을 바꾸자고 요청했어요.");
        });

        acceptEveryPush();
        cafeteriaSupportExchangeService.accept(employeeId("김민수"), cafeteriaSupportExchangeRequestRepository.findAll().getFirst().getId());
        assertThat(waitForMessages(1)).singleElement().satisfies(sent -> {
            assertThat(sent.name()).isEqualTo("홍길동");
            assertThat(sent.message().body()).isEqualTo("김민수 님이 교환을 수락했어요. 이제 11월 6일 (금)에 식당지원을 가요.");
        });
    }

    @Test
    @DisplayName("프로필 한마디가 달리면 받은 사람에게 알리고 익명이면 이름을 숨긴다")
    void profileMessagesNotifyTheRecipient() {
        register("홍길동");
        register("김민수");
        subscribe("홍길동", "김민수");

        profileMessageService.create(employeeId("홍길동"), employeeId("김민수"), "고마워요", true);
        assertThat(waitForMessages(1)).singleElement().satisfies(sent -> {
            assertThat(sent.name()).isEqualTo("홍길동");
            assertThat(sent.message().body()).isEqualTo("누군가 내 프로필에 한마디를 남겼어요.");
        });
    }

    @Test
    @DisplayName("직원은 푸시 서비스 주소로만 알림을 구독하고 해지할 수 있다")
    void staffSubscribeOnlyWithPushServiceEndpoints() throws Exception {
        register("홍길동");
        Keys keys = createKeys();
        String body = "{\"endpoint\":\"https://fcm.googleapis.com/fcm/send/abc\",\"keys\":{\"p256dh\":\"" + keys.p256dh() + "\",\"auth\":\"" + keys.auth() + "\"}}";
        mockMvc.perform(post("/push-subscriptions").with(testUser("홍길동", "STAFF")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/push-subscriptions").with(testUser("홍길동", "STAFF")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(body.replace("fcm.googleapis.com", "example.com")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/push-subscriptions").with(testUser("admin", "ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        assertThat(pushSubscriptionRepository.findAll()).singleElement()
                .satisfies(subscription -> assertThat(subscription.getEmployeeId()).isEqualTo(employeeId("홍길동")));

        mockMvc.perform(get("/push-subscriptions/public-key").with(testUser("홍길동", "STAFF")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicKey").isNotEmpty());
        mockMvc.perform(delete("/push-subscriptions").with(testUser("홍길동", "STAFF")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"endpoint\":\"https://fcm.googleapis.com/fcm/send/abc\"}"))
                .andExpect(status().isNoContent());
        assertThat(pushSubscriptionRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("푸시 서비스가 없어진 구독이라고 하면 구독을 지운다")
    void goneSubscriptionsAreRemoved() {
        registerFacility("홍길동");
        subscribe("홍길동");
        clearInvocations(pushSender);
        when(pushSender.send(any(), any())).thenReturn(false);
        now("15:35");
        facilityChoreService.remindOverdueChores();
        verify(pushSender, timeout(WAIT_MILLIS).atLeastOnce()).send(any(), any());
        long deadline = System.currentTimeMillis() + WAIT_MILLIS;
        while (pushSubscriptionRepository.count() > 0 && System.currentTimeMillis() < deadline) {
            Thread.onSpinWait();
        }
        assertThat(pushSubscriptionRepository.count()).isZero();
    }

    private Set<String> assigneeNames(WorkPeriod period) {
        return sharingShopTasks(TODAY).stream()
                .filter(task -> task.period() == period)
                .flatMap(task -> task.assignees().stream())
                .map(SharingShopTaskReader.AssigneeView::name)
                .collect(Collectors.toSet());
    }

    private static String describeShift(boolean morning, boolean evening) {
        if (morning && evening) {
            return "오전(09:00)·오후(16:00)";
        }
        return morning ? "오전(09:00)" : "오후(16:00)";
    }

    private void registerFacility(String... names) {
        for (String name : names) {
            rosterService.registerEmployee(name, "staff-password", "FACILITY_SUPPORT");
        }
    }

    private void subscribe(String... names) {
        for (String name : names) {
            Keys keys = createKeys();
            pushSubscriptionService.save(employeeId(name), "https://fcm.googleapis.com/fcm/send/" + name, keys.p256dh(), keys.auth());
        }
    }

    private List<Sent> waitForMessages(int count) {
        verify(pushSender, timeout(WAIT_MILLIS).times(count)).send(any(), any());
        return sentMessages();
    }

    private List<Sent> sentMessages() {
        ArgumentCaptor<PushSubscription> subscriptions = ArgumentCaptor.forClass(PushSubscription.class);
        ArgumentCaptor<PushMessage> messages = ArgumentCaptor.forClass(PushMessage.class);
        verify(pushSender, atLeast(0)).send(subscriptions.capture(), messages.capture());
        List<Sent> sent = new ArrayList<>();
        for (int i = 0; i < subscriptions.getAllValues().size(); i++) {
            Long employeeId = subscriptions.getAllValues().get(i).getEmployeeId();
            sent.add(new Sent(employeeRepository.findById(employeeId).orElseThrow().getName(), messages.getAllValues().get(i)));
        }
        return sent;
    }

    private static Keys createKeys() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
            generator.initialize(new ECGenParameterSpec("secp256r1"));
            ECPublicKey key = (ECPublicKey) generator.generateKeyPair().getPublic();
            byte[] point = new byte[65];
            point[0] = 4;
            copy(key.getW().getAffineX(), point, 1);
            copy(key.getW().getAffineY(), point, 33);
            byte[] auth = new byte[16];
            new Random().nextBytes(auth);
            Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
            return new Keys(encoder.encodeToString(point), encoder.encodeToString(auth));
        } catch (Exception error) {
            throw new IllegalStateException(error);
        }
    }

    private static void copy(BigInteger value, byte[] target, int offset) {
        byte[] bytes = value.toByteArray();
        int length = Math.min(bytes.length, 32);
        System.arraycopy(bytes, bytes.length - length, target, offset + 32 - length, length);
    }

    private record Keys(String p256dh, String auth) {}

    private record Sent(String name, PushMessage message) {}
}
