package com.jangbokhuman.workshare.notification;

import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Arrays;

@Getter
@RequiredArgsConstructor
public enum NotificationType {
    BOILER_ON_OVERDUE("보일러 켜기", "09:05부터 10:00까지 완료하지 않으면 5분마다 출근한 기계실 직원에게"),
    BOILER_OFF_OVERDUE("보일러 끄기", "15:35부터 16:30까지 완료하지 않으면 5분마다 출근한 기계실 직원에게"),
    SECOND_FLOOR_VIDEO_OVERDUE("2층 영상 틀기", "09:05부터 10:00까지 완료하지 않으면 5분마다 출근한 기계실 직원에게"),
    BASEMENT_FAN_ON_OVERDUE("지하 환풍기 켜기", "09:05부터 10:00까지 완료하지 않으면 5분마다 출근한 기계실 직원에게"),
    SHARING_SHOP_SHIFT("나눔가게 배정 완료", "08:50에 그날 나눔가게 담당자에게 맡은 오전·오후 활동을, 관리자가 배정을 바꾸면 바뀐 직원에게 바뀐 내용을"),
    SHARING_SHOP_MORNING_START("나눔가게 오전 업무", "08:59에 그날 오전 나눔가게 담당자에게 09:00 업무 1분 전을"),
    SHARING_SHOP_EVENING_END("나눔가게 오후 업무", "16:44에 그날 오후 나눔가게 담당자에게 16:45 업무 1분 전을"),
    CAFETERIA_SUPPORT_DAY("식당지원 당일", "08:55에 그날 식당지원 담당자에게"),
    CAFETERIA_EXCHANGE_REQUESTED("식당지원 교환 요청", "교환 요청을 받은 직원에게"),
    CAFETERIA_EXCHANGE_ACCEPTED("식당지원 교환 수락", "보낸 교환 요청이 수락되면 요청한 직원에게"),
    PROFILE_MESSAGE("프로필 한마디", "내 프로필에 한마디가 달리면 그 직원에게");

    private final String label;
    private final String description;

    public static NotificationType getByCode(String code) {
        return Arrays.stream(values())
                .filter(type -> type.name().equals(code))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT, "알림 종류를 선택하세요."));
    }
}
