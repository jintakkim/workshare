import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { profileQueryOptions } from "@/features/employee/api";
import { ProfilePage } from "@/features/employee/ProfilePage";
import { getErrorMessage } from "@/shared/api";
import { AppLink } from "@/shared/ui/AppLink";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";
import { PasswordInput } from "@/shared/ui/PasswordInput";

import {
  adminEmployeeQueryOptions,
  useChangeWorkGroup,
  useResetPassword,
  useRetireEmployee,
  useSaveTraining,
} from "./api";
import styles from "./Admin.module.css";

export function AdminEmployeePage({ employeeId }: { employeeId: number }) {
  return (
    <ProfilePage
      employeeId={employeeId}
      backHref="/admin/employees"
      management={<Management employeeId={employeeId} />}
    />
  );
}

function Management({ employeeId }: { employeeId: number }) {
  const { data: profile } = useSuspenseQuery(profileQueryOptions(employeeId));
  const { data: admin } = useSuspenseQuery(adminEmployeeQueryOptions(employeeId));
  const { employee } = profile;
  const changeWorkGroup = useChangeWorkGroup(employeeId);
  const saveTraining = useSaveTraining(employeeId);
  const retire = useRetireEmployee(employeeId);
  const resetPassword = useResetPassword(employeeId);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [workGroup, setWorkGroup] = useState(employee.workGroupCode);
  const [training, setTraining] = useState({ startDate: "", endDate: "" });

  const confirmWorkGroup = () => {
    const impact = admin.workGroupChangeImpacts.find((item) => item.workGroupCode === workGroup);
    const warning = impact?.activityNames.length
      ? `${impact.workGroupLabel} 직군으로 바꾸면 ${impact.activityNames.join(", ")}에서 자동으로 빠져요. 바꿀까요?`
      : "직군을 바꿀까요? 이미 확정된 배정은 그대로예요.";
    if (!window.confirm(warning)) return;
    changeWorkGroup.mutate(workGroup, {
      onSuccess: ({ removedActivityNames }) =>
        notify.success(
          removedActivityNames.length > 0
            ? `직군을 바꿨어요. ${removedActivityNames.join(", ")}에서 빠졌어요.`
            : "직군을 바꿨어요. 이미 확정된 배정은 그대로예요.",
        ),
      onError: (error) => notify.error(getErrorMessage(error)),
    });
  };

  return (
    <>
      <Card aria-labelledby="work-title">
        <h2 id="work-title">근무 정보</h2>
        <p className={styles.muted}>인원 변경 적용일 · {admin.effectiveDate}</p>
        <p className={styles.muted}>소집일 · {employee.activeFrom}</p>
        <div style={{ marginTop: 12 }}>
          <AppLink href={`/admin/leave?employeeId=${employee.id}`} className={styles.subtitle}>
            이 직원의 휴가 일정 →
          </AppLink>
        </div>
        {!employee.excludedByAdmin && (
          <div className={styles.form} style={{ marginTop: 16 }}>
            <label className={styles.field}>
              직군
              <select
                value={workGroup}
                onChange={(event) => {
                  setWorkGroup(event.target.value);
                }}
              >
                {admin.workGroups.map((group) => (
                  <option key={group.code} value={group.code}>
                    {group.label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="secondary"
              disabled={workGroup === employee.workGroupCode || changeWorkGroup.isPending}
              onClick={confirmWorkGroup}
            >
              직군 변경
            </Button>
          </div>
        )}
      </Card>
      {!employee.excludedByAdmin && (
        <Card aria-labelledby="training-title">
          <h2 id="training-title">교육·훈련 기간</h2>
          <p className={styles.muted}>
            훈련소나 직무교육처럼 복지관에 나오지 않는 기간이에요. 그동안은 봉급만 계산하고 교통비·식비는 빠지며,
            나눔가게 배정에서도 빠져요. 주말과 휴일은 빼고 등록해요.
          </p>
          <form
            className={styles.form}
            style={{ marginTop: 12 }}
            onSubmit={(event) => {
              event.preventDefault();
              saveTraining.mutate(training, {
                onSuccess: ({ savedDays }) => {
                  setTraining({ startDate: "", endDate: "" });
                  notify.success(`교육·훈련 ${savedDays}일을 등록했어요.`);
                },
                onError: (error) => notify.error(getErrorMessage(error)),
              });
            }}
          >
            <div className={styles.row}>
              <label className={styles.field}>
                시작일
                <input
                  type="date"
                  required
                  value={training.startDate}
                  onChange={(event) => {
                    setTraining((current) => ({ ...current, startDate: event.target.value }));
                  }}
                />
              </label>
              <label className={styles.field}>
                종료일
                <input
                  type="date"
                  required
                  value={training.endDate}
                  onChange={(event) => {
                    setTraining((current) => ({ ...current, endDate: event.target.value }));
                  }}
                />
              </label>
            </div>
            <Button type="submit" variant="secondary" disabled={saveTraining.isPending}>
              교육·훈련으로 등록
            </Button>
          </form>
        </Card>
      )}
      <Card aria-labelledby="password-title">
        <h2 id="password-title">비밀번호 초기화</h2>
        <p className={styles.muted}>
          직원이 비밀번호를 잊었을 때 임시 비밀번호로 바꿔요. 다른 기기의 자동 로그인은 풀려요. 임시 비밀번호를 알려주고
          내 프로필에서 바꾸게 해주세요.
        </p>
        <form
          className={styles.form}
          style={{ marginTop: 12 }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!window.confirm(`${employee.name} 님의 비밀번호를 임시 비밀번호로 바꿀까요?`)) return;
            resetPassword.mutate(temporaryPassword, {
              onSuccess: () => {
                setTemporaryPassword("");
                notify.success("비밀번호를 바꿨어요. 임시 비밀번호로 로그인할 수 있어요.");
              },
              onError: (error) => notify.error(getErrorMessage(error)),
            });
          }}
        >
          <label className={styles.field}>
            임시 비밀번호
            <PasswordInput
              required
              minLength={8}
              maxLength={20}
              autoComplete="new-password"
              placeholder="8~20자"
              value={temporaryPassword}
              onChange={(event) => {
                setTemporaryPassword(event.target.value);
              }}
            />
          </label>
          <Button type="submit" variant="secondary" disabled={resetPassword.isPending}>
            비밀번호 초기화
          </Button>
        </form>
      </Card>
      {!employee.excludedByAdmin && (
        <Card aria-labelledby="retire-title">
          <h2 id="retire-title">업무 인원에서 제외</h2>
          <p className={styles.muted}>지난 배정 기록과 프로필은 남아요. 마감 뒤에 바꾸면 내일부터 적용돼요.</p>
          <Button
            variant="secondary"
            className={styles.danger}
            style={{ marginTop: 12 }}
            disabled={retire.isPending}
            onClick={() => {
              if (!window.confirm(`${employee.name} 님을 업무 인원에서 제외할까요?`)) return;
              retire.mutate(undefined, {
                onSuccess: ({ effectiveDate }) => notify.success(`${effectiveDate}부터 업무 인원에서 제외해요.`),
                onError: (error) => notify.error(getErrorMessage(error)),
              });
            }}
          >
            인원 제외
          </Button>
        </Card>
      )}
    </>
  );
}
