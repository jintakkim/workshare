import { useSuspenseQuery } from "@tanstack/react-query";

import { getErrorMessage } from "@/shared/api";
import { AppLink } from "@/shared/ui/AppLink";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";

import { activitiesQueryOptions, activityQueryOptions, useToggleMember } from "./api";
import styles from "./Admin.module.css";

export function ActivitiesPage() {
  const { data: cards } = useSuspenseQuery(activitiesQueryOptions);
  return (
    <div className={styles.page}>
      <PageHeading title="활동" />
      <p className={styles.lead}>활동마다 담당 직원을 정해요. 담당 직원만 그 활동 배정에 들어가요.</p>
      <div className={styles.stack}>
        {cards.map((card) => (
          <AppLink key={card.code} href={`/admin/activities/${card.code}`}>
            <Card>
              <h2>{card.name}</h2>
              <p className={styles.muted}>{card.description}</p>
              <p className={styles.subtitle} style={{ marginTop: 10 }}>
                담당 {card.members}명 →
              </p>
            </Card>
          </AppLink>
        ))}
      </div>
    </div>
  );
}

export function ActivityPage({ code }: { code: string }) {
  const { data: activity } = useSuspenseQuery(activityQueryOptions(code));
  const toggle = useToggleMember(code);
  const members = activity.candidates.filter((candidate) => candidate.registered).length;

  return (
    <div className={styles.page}>
      <AppLink href="/admin/activities" className={styles.muted}>
        ← 활동 목록
      </AppLink>
      <PageHeading title={activity.name} section={`담당 ${members}명`} />
      <p className={styles.lead}>{activity.description}</p>
      <Card className={styles.stack}>
        {activity.candidates.length === 0 ? (
          <p className={styles.muted}>이 활동을 맡을 수 있는 직원이 없어요.</p>
        ) : (
          <ul className={styles.list}>
            {activity.candidates.map((candidate) => (
              <li key={candidate.id}>
                <span>
                  <strong>{candidate.name}</strong> <span className={styles.muted}>{candidate.groupName}</span>
                </span>
                <button
                  type="button"
                  className={styles.chip}
                  aria-pressed={candidate.registered}
                  disabled={toggle.isPending}
                  onClick={() => {
                    toggle.mutate(
                      { employeeId: candidate.id, member: !candidate.registered },
                      {
                        onSuccess: () =>
                          notify.success(
                            candidate.registered
                              ? `${candidate.name} 님을 뺐어요.`
                              : `${candidate.name} 님을 넣었어요.`,
                          ),
                        onError: (error) => notify.error(getErrorMessage(error)),
                      },
                    );
                  }}
                >
                  {candidate.registered ? "담당" : "추가"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
