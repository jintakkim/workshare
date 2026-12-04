import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useEffect, useRef, useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { getLeaveLabel } from "@/shared/lib/attendance";
import { parseIsoDate } from "@/shared/lib/dates";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Button } from "@/shared/ui/Button";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { payQueryOptions, useSaveTransportFee, type PayView } from "./api";
import styles from "./PayPage.module.css";

const amountOf = (amount: number) => amount.toLocaleString("ko-KR");
const won = (amount: number) => `${amountOf(amount)}원`;
const monthNumber = (yearMonth: string) => Number(yearMonth.split("-")[1]);
const formatDay = (date: string) => format(parseIsoDate(date), "M월 d일 (E)", { locale: ko });

function shiftMonth(month: string, step: number): string {
  const [year = 0, value = 1] = month.split("-").map(Number);
  return format(new Date(year, value - 1 + step, 1), "yyyy-MM");
}

interface PayPageProps {
  month: string | undefined;
  onMonthChange: (month: string | undefined) => void;
}

export function PayPage({ month, onMonthChange }: PayPageProps) {
  const { data: view, isPlaceholderData } = useQuery({ ...payQueryOptions(month), placeholderData: keepPreviousData });
  if (!view) return null;
  const { payslip } = view;

  return (
    <div className={styles.page}>
      <PageHeading title="내 월급 조회" />
      <div className={clsx(styles.body, isPlaceholderData && styles.loading)} aria-busy={isPlaceholderData}>
        <nav className={styles.monthNav} aria-label="지급월 이동">
          <button
            type="button"
            className={styles.arrow}
            aria-label="이전 지급월"
            disabled={!view.hasPreviousMonth}
            onClick={() => {
              onMonthChange(shiftMonth(payslip.payMonth, -1));
            }}
          >
            ‹
          </button>
          <span className={styles.monthLabel}>
            <strong>{monthNumber(payslip.payMonth)}월 지급</strong>
            <small>{monthNumber(payslip.workMonth)}월 근무분</small>
          </span>
          <button
            type="button"
            className={styles.arrow}
            aria-label="다음 지급월"
            disabled={!view.hasNextMonth}
            onClick={() => {
              onMonthChange(shiftMonth(payslip.payMonth, 1));
            }}
          >
            ›
          </button>
        </nav>

        <section className={styles.hero} aria-labelledby="pay-title">
          <p className={styles.payday}>{formatDay(payslip.payday)} 지급 예정</p>
          <h2 id="pay-title" className={styles.amount}>
            {payslip.inService ? (
              <>
                <CountUp value={payslip.total} />
                <span>원</span>
              </>
            ) : (
              <span className={styles.none}>지급액이 없어요</span>
            )}
          </h2>
          {payslip.inService ? (
            <PayShare view={view} />
          ) : (
            <p className={styles.heroNote}>이 달은 복무 기간이 아니에요.</p>
          )}
        </section>

        {payslip.inService && <PayLines view={view} />}

        {payslip.inService && (
          <section className={styles.section} aria-labelledby="days-off-title">
            <h2 id="days-off-title">빠지는 날</h2>
            {payslip.daysOff.length === 0 ? (
              <p className={styles.muted}>이 달은 휴가나 교육으로 빠지는 날이 없어요.</p>
            ) : (
              <ul className={styles.daysOff}>
                {payslip.daysOff.map((day) => (
                  <li key={day.date}>
                    <span className={styles.dayOffDate}>{formatDay(day.date)}</span>
                    <span className={styles.badge}>{getLeaveLabel(day.attendance, day)}</span>
                    <small>{day.effect}</small>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.note}>
              반차는 교통비가 나와요. 오전 반차는 점심 전에 출근하지 않아 식비가 빠져요. 시간으로 쓴 연차·병가는
              교통비와 식비가 모두 나와요. 연차·병가·특별휴가·공가·교육·훈련은 교통비와 식비가 모두 빠지고, 봉급은
              그대로예요.
            </p>
          </section>
        )}

        <TransportFee key={payslip.dailyTransportFee} fee={payslip.dailyTransportFee} dailyMeal={payslip.dailyMeal} />
        <p className={styles.note}>
          매달 10일에 지난달 근무분을 받아요. 예상 금액이라 실제 지급액은 복지관 정산에 따라 조금 다를 수 있어요.
        </p>
      </div>
    </div>
  );
}

const COUNT_UP_MS = 900;

// The amount rolls up to its value, from zero on arrival and from the last month's amount when the month changes.
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(from + (value - from) * eased);
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <>
      <span className={styles.visuallyHidden}>{amountOf(value)}</span>
      <span className={styles.rolling} aria-hidden="true">
        {amountOf(shown)}
      </span>
    </>
  );
}

// One bar split by what makes up the month's pay, so the biggest part is seen before reading any number.
function PayShare({ view }: { view: PayView }) {
  const { payslip } = view;
  const parts = [
    { label: "봉급", amount: payslip.salary, className: styles.salary },
    { label: "교통비", amount: payslip.transportTotal, className: styles.transport },
    { label: "식비", amount: payslip.mealTotal, className: styles.meal },
  ];
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  return (
    <>
      <div className={styles.share} aria-hidden="true">
        {total > 0 &&
          parts.map(
            (part) =>
              part.amount > 0 && (
                <span key={part.label} className={part.className} style={{ flexGrow: part.amount / total }} />
              ),
          )}
      </div>
      <ul className={styles.legend}>
        {parts.map((part) => (
          <li key={part.label}>
            <i className={part.className} aria-hidden="true" />
            {part.label}
            <strong>{won(part.amount)}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

function PayLines({ view }: { view: PayView }) {
  const { payslip } = view;
  return (
    <section className={styles.section} aria-labelledby="lines-title">
      <h2 id="lines-title">상세 내역</h2>
      <dl className={styles.lines}>
        <div>
          <dt>
            봉급
            <small>
              {payslip.rankLabel}
              {view.prorated && ` · ${payslip.servedDays}/${payslip.daysInMonth}일 일할`}
            </small>
          </dt>
          <dd>{won(payslip.salary)}</dd>
        </div>
        <div>
          <dt>
            교통비
            <small>
              {payslip.transportDays}일 × {won(payslip.dailyTransportFee)}
            </small>
          </dt>
          <dd>{won(payslip.transportTotal)}</dd>
        </div>
        <div>
          <dt>
            식비
            <small>
              {payslip.mealDays}일 × {won(payslip.dailyMeal)}
            </small>
          </dt>
          <dd>{won(payslip.mealTotal)}</dd>
        </div>
        <div className={styles.sum}>
          <dt>합계</dt>
          <dd>{won(payslip.total)}</dd>
        </div>
      </dl>
      {payslip.unpaidSickDays > 0 && (
        <p className={styles.muted}>
          병가가 복무 기간 통산 30일을 넘어 {payslip.unpaidSickDays}일은 봉급에서 빠졌어요.
        </p>
      )}
      {payslip.includesFutureDays && <p className={styles.muted}>아직 지나지 않은 날은 정상 출근으로 계산했어요.</p>}
    </section>
  );
}

function TransportFee({ fee, dailyMeal }: { fee: number; dailyMeal: number }) {
  const save = useSaveTransportFee();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(fee));
  const amount = Number(value);
  const valid = value !== "" && Number.isInteger(amount) && amount >= 0 && amount <= 100_000;
  return (
    <section className={styles.section} aria-labelledby="transport-title">
      <div className={styles.feeRow}>
        <h2 id="transport-title">하루 교통비</h2>
        <strong className={styles.feeAmount}>{won(fee)}</strong>
        <BottomSheet
          title="하루 교통비"
          open={open}
          onOpenChange={(next) => {
            if (next) setValue(String(fee));
            setOpen(next);
          }}
          trigger={
            <Button variant="secondary" className={styles.feeButton}>
              바꾸기
            </Button>
          }
        >
          <form
            className={styles.feeForm}
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid) return;
              save.mutate(amount, {
                onSuccess: () => {
                  setOpen(false);
                  notify.success("하루 교통비를 저장했어요.");
                },
                onError: (error) => notify.error(getErrorMessage(error)),
              });
            }}
          >
            <label className={styles.feeField}>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100_000}
                step={10}
                aria-label="하루 교통비"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              />
              <span>원</span>
            </label>
            <p className={styles.muted}>
              기본 3,000원이에요. 실제로 받는 금액이 다르면 바꿔주세요. 식비는 하루 {won(dailyMeal)}으로 정해져 있어요.
            </p>
            <Button type="submit" disabled={!valid || amount === fee || save.isPending}>
              저장
            </Button>
          </form>
        </BottomSheet>
      </div>
    </section>
  );
}
