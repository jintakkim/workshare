package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportDayStarted;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeAccepted;
import com.jangbokhuman.workshare.activity.cafeteria.CafeteriaSupportExchangeRequested;
import com.jangbokhuman.workshare.activity.facility.FacilityChoreOverdue;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopShiftReminded;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopShiftsAnnounced;
import com.jangbokhuman.workshare.activity.sharingshop.SharingShopShiftsChanged;
import com.jangbokhuman.workshare.calendar.WorkPeriod;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeeRepository;
import com.jangbokhuman.workshare.employee.ProfileMessageCreated;

import lombok.RequiredArgsConstructor;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
class NotificationEventListener {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("M월 d일 (E)", Locale.KOREAN);

    private final NotificationService notificationService;
    private final EmployeeRepository employeeRepository;

    @EventListener
    void notifyOverdueChore(FacilityChoreOverdue event) {
        NotificationType type = switch (event.chore()) {
            case BOILER_ON -> NotificationType.BOILER_ON_OVERDUE;
            case BOILER_OFF -> NotificationType.BOILER_OFF_OVERDUE;
            case SECOND_FLOOR_VIDEO -> NotificationType.SECOND_FLOOR_VIDEO_OVERDUE;
            case BASEMENT_FAN_ON -> NotificationType.BASEMENT_FAN_ON_OVERDUE;
        };
        notificationService.send(type, event.employeeIds(), new PushMessage(
                event.chore().getLabel() + "가 아직 완료되지 않았어요. 마쳤다면 완료를 눌러주세요.",
                "/facility-chores",
                "facility-" + event.chore().name()
        ));
    }

    @EventListener
    void notifySharingShopShifts(SharingShopShiftsAnnounced event) {
        Map<String, List<Long>> employeeIdsByShift = event.periodsByEmployeeId().entrySet().stream()
                .collect(Collectors.groupingBy(entry -> describe(entry.getValue()), Collectors.mapping(Map.Entry::getKey, Collectors.toList())));
        employeeIdsByShift.forEach((shift, employeeIds) -> notificationService.send(NotificationType.SHARING_SHOP_SHIFT, employeeIds, new PushMessage(
                "오늘 나눔가게 " + shift + " 활동에 배정되었어요.",
                "/sharing-shop",
                "sharing-shop-" + event.workDate()
        )));
    }

    @TransactionalEventListener(fallbackExecution = true)
    void notifySharingShopShiftsChanged(SharingShopShiftsChanged event) {
        Map<String, List<Long>> employeeIdsByMessage = event.periodsByEmployeeId().entrySet().stream()
                .collect(Collectors.groupingBy(
                        entry -> entry.getValue().isEmpty()
                                ? "오늘 나눔가게 배정에서 빠졌어요."
                                : "오늘 나눔가게 배정이 바뀌었어요. " + describe(entry.getValue()) + " 활동을 맡아요.",
                        Collectors.mapping(Map.Entry::getKey, Collectors.toList())
                ));
        employeeIdsByMessage.forEach((body, employeeIds) -> notificationService.send(NotificationType.SHARING_SHOP_SHIFT, employeeIds, new PushMessage(
                body,
                "/sharing-shop",
                "sharing-shop-" + event.workDate()
        )));
    }

    @EventListener
    void notifySharingShopShiftReminder(SharingShopShiftReminded event) {
        WorkPeriod period = event.period();
        PushMessage message = switch (period) {
            case MORNING -> new PushMessage(
                    "나눔가게 오전 업무 1분 전입니다.",
                    "/sharing-shop",
                    "sharing-shop-start-" + event.workDate()
            );
            case EVENING -> new PushMessage(
                    "나눔가게 오후 업무 1분 전입니다.",
                    "/sharing-shop",
                    "sharing-shop-end-" + event.workDate()
            );
            case UNSPECIFIED -> throw new IllegalArgumentException("시간대가 없는 나눔가게 근무는 알리지 않는다.");
        };
        NotificationType type = period == WorkPeriod.MORNING ? NotificationType.SHARING_SHOP_MORNING_START : NotificationType.SHARING_SHOP_EVENING_END;
        notificationService.send(type, event.employeeIds(), message);
    }

    @EventListener
    void notifyCafeteriaSupportDay(CafeteriaSupportDayStarted event) {
        notificationService.send(NotificationType.CAFETERIA_SUPPORT_DAY, event.employeeIds(), new PushMessage(
                "오늘은 식당지원 날이에요.",
                "/cafeteria-support",
                "cafeteria-support-" + event.workDate()
        ));
    }

    @TransactionalEventListener(fallbackExecution = true)
    void notifyExchangeRequested(CafeteriaSupportExchangeRequested event) {
        notificationService.send(NotificationType.CAFETERIA_EXCHANGE_REQUESTED, List.of(event.recipientId()), new PushMessage(
                getName(event.requesterId()) + " 님이 " + format(event.targetDate()) + " 내 지원일과 " + format(event.sourceDate())
                        + " 지원일을 바꾸자고 요청했어요.",
                "/cafeteria-support",
                "cafeteria-exchange-request"
        ));
    }

    @TransactionalEventListener(fallbackExecution = true)
    void notifyExchangeAccepted(CafeteriaSupportExchangeAccepted event) {
        notificationService.send(NotificationType.CAFETERIA_EXCHANGE_ACCEPTED, List.of(event.requesterId()), new PushMessage(
                getName(event.recipientId()) + " 님이 교환을 수락했어요. 이제 " + format(event.targetDate()) + "에 식당지원을 가요.",
                "/cafeteria-support",
                "cafeteria-exchange-accepted"
        ));
    }

    @TransactionalEventListener(fallbackExecution = true)
    void notifyProfileMessage(ProfileMessageCreated event) {
        String author = event.authorName() == null ? "누군가" : event.authorName() + " 님이";
        notificationService.send(NotificationType.PROFILE_MESSAGE, List.of(event.recipientId()), new PushMessage(
                author + " 내 프로필에 한마디를 남겼어요.",
                "/employees/me",
                "profile-message"
        ));
    }

    private String describe(Set<WorkPeriod> periods) {
        return periods.stream()
                .sorted()
                .map(period -> period.getLabel() + "(" + period.getStartLabel() + ")")
                .collect(Collectors.joining("·"));
    }

    private String getName(Long employeeId) {
        return employeeRepository.findById(employeeId).map(Employee::getName).orElse("동료");
    }

    private static String format(LocalDate date) {
        return DATE_FORMAT.format(date);
    }
}
