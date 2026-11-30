import { useSuspenseQuery } from "@tanstack/react-query";
import { Accordion } from "radix-ui";

import { todayQueryOptions } from "@/features/today/today";
import { formatClockTime } from "@/shared/lib/dates";
import { PageHeading } from "@/shared/ui/PageHeading";

import styles from "./SharingShopText.module.css";

const STEPS = [
  {
    title: "배정 대상 확인",
    body: "나눔가게 담당 직원 중 해당 날짜에 근무하는 사람이 대상이다. 연차·병가·식당지원이 있으면 빠지고, 반차는 근무할 수 있는 시간대에만 배정한다.",
  },
  {
    title: "시간대마다 두 명",
    body: "혼자서는 나눔가게를 운영하기 어려워서, 가능한 사람이 두 명 이상이면 오전·오후에 두 명 이상씩 배정한다. 두 명뿐이면 둘 다 오전·오후를 맡고, 세 명이면 한 명이 두 시간대를 맡는다. 이 기준은 기계실 상주보다 먼저다. 반차 때문에 한 명뿐인 시간대가 생기면 경고가 표시된다.",
  },
  {
    title: "기계실 상주 확인",
    body: "그다음 각 시간대에 기계실 직원이 한 명 이상 남는 조합을 우선한다. 다만 기계실 상주를 위해 누군가에게 두 시간대를 맡기지는 않는다. 예를 들어 네 명이면 두 명·두 명으로 나누고, 상주할 사람이 없으면 경고만 표시한다. 그날 식당지원을 맡은 기계실 직원은 나눔가게에는 넣지 않고, 오후 기계실 상주 인원으로만 센다.",
  },
  {
    title: "오전·오후 인원 배분",
    body: "가능한 많은 직원에게 한 타임을 배정하고, 인원수에 맞는 배분 기준을 적용한다. 가능한 사람이 한 명뿐이면 두 시간대를 모두 맡는다.",
  },
  {
    title: "선호도 반영과 추첨",
    body: "배분 점수가 같으면 선호 시간대를 더 많이 맞추는 조합을 고른다. 예를 들어 5명이면 오전 3명·오후 2명이 기본이고, 선호도에 따라 오전 2명·오후 3명이 될 수도 있다. 우선순위가 같은 조합은 무작위로 결정한다.",
  },
];

export function AllocationRulesPage() {
  const { data: today } = useSuspenseQuery(todayQueryOptions);
  return (
    <div className={styles.page}>
      <PageHeading title="나눔가게" section="선정 기준" />
      <p className={styles.lead}>나눔가게 오전·오후 담당자는 매일 자동으로 정한다. 아래 기준을 순서대로 적용한다.</p>
      <Accordion.Root type="single" collapsible defaultValue="0" className={styles.steps}>
        {STEPS.map((step, index) => (
          <Accordion.Item key={step.title} value={String(index)} className={styles.step}>
            <Accordion.Header asChild>
              <h3>
                <Accordion.Trigger className={styles.stepTrigger}>
                  <span className={styles.stepNumber} aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <strong>{step.title}</strong>
                  <span className={styles.stepArrow} aria-hidden="true" />
                </Accordion.Trigger>
              </h3>
            </Accordion.Header>
            <Accordion.Content className={styles.stepContent}>
              <p>{step.body}</p>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
      <p className={styles.note}>
        휴가는 그날 {formatClockTime(today.leaveCutoff)} 전까지 넣어야 그날 배정에 반영된다.
      </p>
    </div>
  );
}
