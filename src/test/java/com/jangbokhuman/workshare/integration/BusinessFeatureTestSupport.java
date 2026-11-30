package com.jangbokhuman.workshare.integration;

import com.jangbokhuman.workshare.activity.DailyAllocationService;
import com.jangbokhuman.workshare.activity.Activity;
import com.jangbokhuman.workshare.activity.ActivityManagementService;
import com.jangbokhuman.workshare.activity.ActivityRegistrationRepository;
import com.jangbokhuman.workshare.activity.ActivityRegistrationService;
import com.jangbokhuman.workshare.activity.AllocationScheduler;
import com.jangbokhuman.workshare.activity.AssignmentGuard;
import com.jangbokhuman.workshare.activity.DailyActivityParticipationPolicy;
import com.jangbokhuman.workshare.activity.RosterReader;
import com.jangbokhuman.workshare.activity.Worker;
import com.jangbokhuman.workshare.activity.TaskAssignmentRepository;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTaskReader;
import com.jangbokhuman.workshare.activity.WorkTaskRepository;
import com.jangbokhuman.workshare.activity.WorkTaskService;
import com.jangbokhuman.workshare.calendar.HolidayCalendarService;
import com.jangbokhuman.workshare.calendar.HolidayRepository;
import com.jangbokhuman.workshare.calendar.HolidayService;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeePhotoRepository;
import com.jangbokhuman.workshare.employee.ProfileMessageRepository;
import com.jangbokhuman.workshare.employee.EmployeeRepository;
import com.jangbokhuman.workshare.employee.RosterService;
import com.jangbokhuman.workshare.attendance.Attendance;
import com.jangbokhuman.workshare.attendance.LeaveCalendarService;
import com.jangbokhuman.workshare.attendance.LeaveRequestRepository;
import com.jangbokhuman.workshare.attendance.LeaveRequestService;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportAssignmentRepository;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeRequestRepository;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeService;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportRequirementRepository;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportQueryService;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportScheduleService;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTimePreferenceService;
import com.jangbokhuman.workshare.activity.sharingshop.Preference;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopTimePreferenceRepository;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopShiftScheduler;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportDayScheduler;
import com.jangbokhuman.workshare.activity.facility.FacilityChoreCompletionRepository;
import com.jangbokhuman.workshare.activity.facility.FacilityChoreScheduler;
import com.jangbokhuman.workshare.notification.NotificationSettingRepository;
import com.jangbokhuman.workshare.notification.PushSender;
import com.jangbokhuman.workshare.notification.PushSubscriptionRepository;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import com.jangbokhuman.workshare.config.AuthenticatedUser;
import com.jangbokhuman.workshare.config.WorkSettings;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

@SpringBootTest(
        properties = {
            "spring.datasource.url=jdbc:h2:mem:workshare_test;DB_CLOSE_DELAY=-1",
            "app.admin-password=test-admin-password-2026",
            "app.remember-me-key=test-remember-me-key-0123456789abcdef"
        })
@org.springframework.test.context.ActiveProfiles("test")
@AutoConfigureMockMvc
@Import(BusinessFeatureTestSupport.TestConfiguration.class)
abstract class BusinessFeatureTestSupport {
    static final LocalDate TODAY = LocalDate.of(2026, 11, 4);
    @Autowired LeaveRequestService leaveRequestService;
    @Autowired SharingShopTimePreferenceService sharingShopTimePreferenceService;
    @Autowired RosterService rosterService;
    @Autowired HolidayService holidayService;
    @Autowired LeaveCalendarService leaveCalendarService;
    @Autowired SharingShopTaskReader sharingShopTaskReader;
    @Autowired RosterReader rosterReader;
    @Autowired DailyActivityParticipationPolicy dailyActivityParticipationPolicy;
    @Autowired TestClock testClock;
    @Autowired WorkSettings workSettings;
    @Autowired EmployeeRepository employeeRepository;
    @Autowired EmployeePhotoRepository employeePhotoRepository;
    @Autowired ProfileMessageRepository profileMessageRepository;
    @Autowired LeaveRequestRepository leaveRequestRepository;
    @Autowired SharingShopTimePreferenceRepository sharingShopTimePreferenceRepository;
    @Autowired ActivityManagementService activityManagementService;
    @Autowired ActivityRegistrationRepository activityRegistrationRepository;
    @Autowired ActivityRegistrationService activityRegistrationService;
    @Autowired HolidayCalendarService holidayCalendarService;
    @Autowired AssignmentGuard assignmentGuard;
    @Autowired HolidayRepository holidayRepository;
    @Autowired WorkTaskRepository workTaskRepository;
    @Autowired TaskAssignmentRepository taskAssignmentRepository;
    @Autowired WorkTaskService workTaskService;
    @Autowired DailyAllocationService dailyAllocationService;
    @Autowired MockMvc mockMvc;
    @Autowired CafeteriaSupportRequirementRepository cafeteriaSupportRequirementRepository;
    @Autowired CafeteriaSupportAssignmentRepository cafeteriaSupportAssignmentRepository;
    @Autowired CafeteriaSupportExchangeRequestRepository cafeteriaSupportExchangeRequestRepository;
    @Autowired CafeteriaSupportScheduleService cafeteriaSupportScheduleService;
    @Autowired CafeteriaSupportQueryService cafeteriaSupportQueryService;
    @Autowired CafeteriaSupportExchangeService cafeteriaSupportExchangeService;

    // Prevent wall-clock background triggers; feature scenarios invoke the real allocation entry
    // point explicitly.
    @MockitoBean(enforceOverride = true)
    AllocationScheduler scheduledAllocation;

    @MockitoBean(enforceOverride = true)
    FacilityChoreScheduler facilityChoreScheduler;

    @MockitoBean(enforceOverride = true)
    SharingShopShiftScheduler sharingShopShiftScheduler;

    @MockitoBean(enforceOverride = true)
    CafeteriaSupportDayScheduler cafeteriaSupportDayScheduler;

    // No test reaches a real push service.
    @MockitoBean
    PushSender pushSender;

    @Autowired PushSubscriptionRepository pushSubscriptionRepository;
    @Autowired NotificationSettingRepository notificationSettingRepository;
    @Autowired FacilityChoreCompletionRepository facilityChoreCompletionRepository;

    AllocationScheduler allocationScheduler;

    @BeforeEach
    void reset() {
        allocationScheduler = new AllocationScheduler(dailyAllocationService, workSettings);
        testClock.set(TODAY.atTime(8, 30));
        cafeteriaSupportExchangeRequestRepository.deleteAll();
        cafeteriaSupportAssignmentRepository.deleteAll();
        cafeteriaSupportRequirementRepository.deleteAll();
        activityRegistrationRepository.deleteAll();
        taskAssignmentRepository.deleteAllInBatch();
        workTaskRepository.deleteAll();
        sharingShopTimePreferenceRepository.deleteAll();
        leaveRequestRepository.deleteAll();
        holidayRepository.deleteAll();
        employeePhotoRepository.deleteAll();
        profileMessageRepository.deleteAll();
        pushSubscriptionRepository.deleteAll();
        notificationSettingRepository.deleteAll();
        facilityChoreCompletionRepository.deleteAll();
        employeeRepository.deleteAll();
    }

    void register(String name) {
        rosterService.registerEmployee(name, "staff-password", "GENERAL");
        registerForActivity(Activity.SHARING_SHOP, name);
    }

    protected void registerForActivity(Activity activityCode, String... names) {
        for (String name : names) {
            activityRegistrationService.addRegistration(activityCode.getCode(), employeeId(name));
        }
    }

    void now(String time) {
        testClock.set(TODAY.atTime(LocalTime.parse(time)));
    }

    protected SharingShopTaskReader.TaskView task(List<SharingShopTaskReader.TaskView> views, String code) {
        return views.stream().filter(t -> t.code().equals(code)).findFirst().orElseThrow();
    }

    protected List<SharingShopTaskReader.TaskView> sharingShopTasks(LocalDate date) {
        return sharingShopTaskReader.getTasks(date);
    }

    protected List<Worker> sharingShopWorkers(LocalDate date) {
        return rosterReader.getWorkersOn(Activity.SHARING_SHOP, date);
    }

    protected boolean canJoinSharingShop(Long employeeId, LocalDate date) {
        Employee employee = employeeRepository.findById(employeeId).orElseThrow();
        return dailyActivityParticipationPolicy.evaluateAvailability(employee, Activity.SHARING_SHOP, date).allowed();
    }

    protected void saveRequest(
            String name,
            LocalDate date,
            Attendance attendance,
            Preference preference
    ) {
        leaveRequestService.save(employeeId(name), date, attendance);
        sharingShopTimePreferenceService.save(employeeId(name), preference);
    }

    protected void registerRestaurant(String name) {
        rosterService.registerEmployee(name, "staff-password", "RESTAURANT");
    }

    protected RequestPostProcessor testUser(String name, String role) {
        Long id =
                role.equals("ADMIN")
                        ? null
                        : employeeRepository.findByName(name).map(Employee::getId).orElse(-1L);
        return user(new AuthenticatedUser(id, name, "unused-password", true, role));
    }

    // Extra fields such as another employee's ID are sent on purpose: the server must ignore them.
    protected MockHttpServletRequestBuilder preferenceRequest(String timePreference, String... extraFields) {
        StringBuilder body = new StringBuilder("{\"timePreference\": \"" + timePreference + "\"");
        for (int i = 0; i + 1 < extraFields.length; i += 2) {
            body.append(", \"").append(extraFields[i]).append("\": \"").append(extraFields[i + 1]).append("\"");
        }
        return put("/api/sharing-shop/time-preference")
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(body.append("}").toString());
    }

    protected MockHttpServletRequestBuilder scheduleRequest(Object date, String attendance) {
        return put("/api/schedule/days/" + date)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"attendance\": \"" + attendance + "\"}");
    }

    protected MockHttpServletRequestBuilder periodRequest(String url, String serviceStartDate, String serviceEndDate) {
        String start = serviceStartDate == null ? "null" : "\"" + serviceStartDate + "\"";
        String end = serviceEndDate == null ? "null" : "\"" + serviceEndDate + "\"";
        return put(url)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"serviceStartDate\": " + start + ", \"serviceEndDate\": " + end + "}");
    }

    protected MockHttpServletRequestBuilder adminLeaveRequest(Object employeeId, Object date, String attendance) {
        return put("/api/admin/employees/" + employeeId + "/leave/" + date)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"attendance\": \"" + attendance + "\"}");
    }

    protected MockHttpServletRequestBuilder supportRosterRequest(Map<LocalDate, List<Long>> changes) {
        LocalDate first = changes.keySet().iterator().next();
        String days = changes.entrySet().stream()
                .map(change -> "{\"date\": \"" + change.getKey() + "\", \"employeeIds\": " + change.getValue() + "}")
                .collect(java.util.stream.Collectors.joining(", "));
        return put("/api/admin/cafeteria-support/" + YearMonth.from(first))
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"days\": [" + days + "]}");
    }

    protected MockHttpServletRequestBuilder loginRequest(String name, String password) {
        try {
            return org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/session")
                    .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                    .content(new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(Map.of("name", name, "password", password)));
        } catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalStateException(error);
        }
    }

    protected Long employeeId(String name) {
        return employeeRepository.findByName(name).orElseThrow().getId();
    }

    protected void requireCafeteriaWorkers(int count) {
        cafeteriaSupportScheduleService.changeRequiredWorkers(count);
    }

    protected void supportOn(LocalDate date, String... names) {
        cafeteriaSupportScheduleService.saveMonth(
                YearMonth.from(date),
                Map.of(date, Arrays.stream(names).map(this::employeeId).toList()));
    }

    protected Long supportEntry(LocalDate date, String name) {
        return cafeteriaSupportAssignmentRepository
                .findByWorkDate(date)
                .stream()
                .filter(a -> a.getEmployeeId().equals(employeeId(name)))
                .findFirst()
                .orElseThrow()
                .getId();
    }

    @org.springframework.boot.test.context.TestConfiguration
    static class TestConfiguration {
        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }
    }

    static class TestClock extends Clock {
        private final AtomicReference<Instant> currentInstantReference =
                new AtomicReference<>(
                        TODAY.atTime(8, 30).atZone(ZoneId.of("Asia/Seoul")).toInstant());

        void set(LocalDateTime dateTime) {
            currentInstantReference.set(dateTime.atZone(getZone()).toInstant());
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("Asia/Seoul");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(instant(), zone);
        }

        @Override
        public Instant instant() {
            return currentInstantReference.get();
        }
    }
}
