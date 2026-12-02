import { useSuspenseQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useDeferredValue, useState, type ReactNode } from "react";

import { getErrorMessage } from "@/shared/api";
import { formatDayLabel, formatWeekday, parseIsoDate } from "@/shared/lib/dates";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import {
  exchangeQueryOptions,
  useAcceptExchange,
  useDismissExchange,
  useRequestExchange,
  type ExchangeRequestView,
  type Slot,
} from "./api";
import styles from "./Cafeteria.module.css";

const formatShortDate = (date: string) => format(parseIsoDate(date), "M월 d일 (E)", { locale: ko });
const formatDeadline = (dateTime: string) => format(new Date(dateTime), "M월 d일 HH:mm", { locale: ko });

interface ExchangePageProps {
  sourceId: number | undefined;
  onSelectSource: (sourceId: number | undefined) => void;
}

export function MySupportPage({ sourceId, onSelectSource }: ExchangePageProps) {
  const { data: page } = useSuspenseQuery(exchangeQueryOptions(sourceId));
  const requestedSources = new Set(page.outgoing.map((request) => request.source.id));
  const source = sourceId === undefined ? undefined : page.mine.find((slot) => slot.id === sourceId && slot.editable);

  return (
    <div className={styles.page}>
      <PageHeading title="식당지원" section="내 식당지원 일정" />
      <p className={styles.lead}>
        바꾸고 싶은 날짜를 고르고 상대 일정을 선택하면 지원일 교환 요청이 전달돼요. 보낸 요청과 받은 요청은 받은·보낸
        요청에서 볼 수 있어요.
      </p>

      <Card className={styles.card} aria-labelledby="mine-title">
        <h2 id="mine-title">내 식당지원일</h2>
        <p className={styles.muted}>오늘부터 3개월 뒤까지의 일정이에요. 바꾸고 싶은 날짜의 바꾸기를 눌러주세요.</p>
        {page.mine.length === 0 ? (
          <p className={styles.muted}>등록된 식당지원 일정이 없어요.</p>
        ) : (
          <ul className={styles.mySlots}>
            {page.mine.map((slot) => (
              <li key={slot.id}>
                <DateTile date={slot.date} />
                <span className={styles.slotLabel}>
                  {formatDayLabel(slot.date)}
                  {!slot.editable && <span className={styles.badge}>마감</span>}
                  {slot.editable && requestedSources.has(slot.id) && (
                    <span className={clsx(styles.badge, styles.waiting)}>교환 요청 중</span>
                  )}
                </span>
                {slot.editable && (
                  <BottomSheet
                    title="지원일 바꾸기"
                    open={slot.id === source?.id}
                    onOpenChange={(open) => {
                      onSelectSource(open ? slot.id : undefined);
                    }}
                    trigger={
                      <Button variant="secondary" className={styles.small}>
                        바꾸기
                      </Button>
                    }
                  >
                    {source && (
                      <ExchangeForm
                        source={source}
                        candidates={page.candidates}
                        onDone={() => {
                          onSelectSource(undefined);
                        }}
                      />
                    )}
                  </BottomSheet>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ExchangeRequestsPage() {
  const { data: page } = useSuspenseQuery(exchangeQueryOptions(undefined));
  const accept = useAcceptExchange();
  const dismiss = useDismissExchange();

  const run = (action: Promise<unknown>, message: string) => {
    action.then(
      () => notify.success(message),
      (error: unknown) => notify.error(getErrorMessage(error)),
    );
  };

  return (
    <div className={styles.page}>
      <PageHeading title="식당지원" section="받은·보낸 요청" />
      <p className={styles.lead}>받은 요청은 두 날짜 모두 당일 08:49 전까지 수락해야 해요.</p>

      <Card className={clsx(styles.card, page.incoming.length > 0 && styles.inbox)} aria-labelledby="incoming-title">
        <h2 id="incoming-title">
          받은 교환 요청
          {page.incoming.length > 0 && <span className={styles.count}>{page.incoming.length}</span>}
        </h2>
        {page.incoming.length === 0 && <p className={styles.muted}>받은 요청이 없어요.</p>}
        {page.incoming.map((request) => (
          <ExchangeCard key={request.id} request={request} direction="incoming">
            <div className={styles.actions}>
              <Button
                disabled={accept.isPending}
                onClick={() => {
                  run(accept.mutateAsync(request.id), "교환을 수락했어요. 두 날짜의 지원 담당자가 바뀌었어요.");
                }}
              >
                교환 수락
              </Button>
              <Button
                variant="secondary"
                disabled={dismiss.isPending}
                onClick={() => {
                  run(dismiss.mutateAsync(request.id), "교환 요청을 거절했어요.");
                }}
              >
                거절
              </Button>
            </div>
          </ExchangeCard>
        ))}
      </Card>

      <Card className={styles.card} aria-labelledby="outgoing-title">
        <h2 id="outgoing-title">보낸 교환 요청</h2>
        {page.outgoing.length === 0 && <p className={styles.muted}>보낸 요청이 없어요.</p>}
        {page.outgoing.map((request) => (
          <ExchangeCard key={request.id} request={request} direction="outgoing">
            <Button
              variant="secondary"
              className={styles.cancel}
              disabled={dismiss.isPending}
              onClick={() => {
                run(dismiss.mutateAsync(request.id), "교환 요청을 취소했어요.");
              }}
            >
              요청 취소
            </Button>
          </ExchangeCard>
        ))}
      </Card>
    </div>
  );
}

function ExchangeForm({ source, candidates, onDone }: { source: Slot; candidates: Slot[]; onDone: () => void }) {
  const send = useRequestExchange();
  const [targetId, setTargetId] = useState<number | undefined>(undefined);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());
  const visible = candidates.filter((slot) => slot.name.includes(deferredQuery));
  const target = candidates.find((slot) => slot.id === targetId);

  return (
    <form
      className={styles.exchangeForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (targetId === undefined) return;
        send.mutate(
          { sourceId: source.id, targetId },
          {
            onSuccess: () => {
              notify.success("상대 직원에게 교환을 요청했어요. 수락 전까지 지원표는 그대로예요.");
              onDone();
            },
            onError: (error) => notify.error(getErrorMessage(error)),
          },
        );
      }}
    >
      <div className={styles.swap}>
        <div className={styles.side}>
          <span className={styles.owner}>넘기는 날 · 나</span>
          <strong>{formatShortDate(source.date)}</strong>
        </div>
        <span className={styles.arrow} aria-label="맞교환">
          ⇄
        </span>
        <div className={clsx(styles.side, !target && styles.sideEmpty)}>
          <span className={styles.owner}>{target ? `받는 날 · ${target.name} 님` : "받는 날"}</span>
          <strong>{target ? formatShortDate(target.date) : "골라주세요"}</strong>
        </div>
      </div>
      {candidates.length === 0 ? (
        <p className={styles.muted}>
          이 날짜와 바꿀 수 있는 상대 일정이 없어요. 상대가 휴가이거나 이미 다른 지원이 있는 날짜는 보이지 않아요.
        </p>
      ) : (
        <>
          {candidates.length > 6 && (
            <input
              type="search"
              className={styles.search}
              placeholder="이름으로 찾기"
              aria-label="이름으로 찾기"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          )}
          <ul className={styles.candidates} role="radiogroup" aria-label="바꿀 상대 일정">
            {visible.map((slot) => (
              <li key={slot.id}>
                <label className={clsx(styles.candidate, slot.id === targetId && styles.chosen)}>
                  <input
                    type="radio"
                    name="targetId"
                    checked={slot.id === targetId}
                    onChange={() => {
                      setTargetId(slot.id);
                    }}
                  />
                  <span className={styles.candidateDate}>{formatShortDate(slot.date)}</span>
                  <span className={styles.candidateName}>{slot.name}</span>
                </label>
              </li>
            ))}
            {visible.length === 0 && <li className={styles.muted}>찾는 이름이 없어요.</li>}
          </ul>
          <div className={styles.sheetActions}>
            <Button type="submit" loading={send.isPending} disabled={targetId === undefined}>
              교환 요청 보내기
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

function ExchangeCard({
  request,
  direction,
  children,
}: {
  request: ExchangeRequestView;
  direction: "incoming" | "outgoing";
  children: ReactNode;
}) {
  const giving = direction === "incoming" ? request.target : request.source;
  const receiving = direction === "incoming" ? request.source : request.target;
  return (
    <article className={styles.request}>
      <div className={styles.swap}>
        <div className={styles.side}>
          <span className={styles.owner}>받는 날 · {receiving.name} 님</span>
          <strong>{formatShortDate(receiving.date)}</strong>
        </div>
        <span className={styles.arrow} aria-label="맞교환">
          ⇄
        </span>
        <div className={styles.side}>
          <span className={styles.owner}>넘기는 날 · 나</span>
          <strong>{formatShortDate(giving.date)}</strong>
        </div>
      </div>
      <p className={styles.muted}>
        {direction === "incoming"
          ? `${formatDeadline(request.expiresAt)}까지 수락할 수 있어요.`
          : `수락 대기 · ${formatDeadline(request.expiresAt)} 마감`}
      </p>
      {children}
    </article>
  );
}

export function DateTile({ date, highlighted = false }: { date: string; highlighted?: boolean }) {
  return (
    <span className={clsx(styles.dateTile, highlighted && styles.dateTileMine)}>
      <strong>{parseIsoDate(date).getDate()}</strong>
      <span>{formatWeekday(date)}</span>
    </span>
  );
}
