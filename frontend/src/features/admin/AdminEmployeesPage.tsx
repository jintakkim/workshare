import { zodResolver } from "@hookform/resolvers/zod";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { RankInsignia } from "@/features/employee/RankInsignia";
import { getErrorMessage } from "@/shared/api";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";
import { PageHeading } from "@/shared/ui/PageHeading";
import { PasswordInput } from "@/shared/ui/PasswordInput";

import employeeStyles from "../employee/Employees.module.css";
import { adminEmployeesQueryOptions, useRegisterEmployee } from "./api";
import styles from "./Admin.module.css";

const registrationSchema = z.object({
  name: z.string().regex(/^[가-힣]{1,30}$/, "이름은 한글 30자까지 쓸 수 있어요."),
  password: z
    .string()
    .regex(/^[A-Za-z0-9!@#$%_-]{8,20}$/, "비밀번호는 8~20자의 영문, 숫자, 특수문자 !@#$%_-로 입력해주세요."),
  workGroupCode: z.string().min(1, "직군을 골라주세요."),
});

export function AdminEmployeesPage() {
  const { data } = useSuspenseQuery(adminEmployeesQueryOptions);
  const register = useRegisterEmployee();
  const form = useForm({
    resolver: zodResolver(registrationSchema),
    defaultValues: { name: "", password: "", workGroupCode: "" },
  });
  const firstError = Object.values(form.formState.errors)[0]?.message;

  return (
    <div className={styles.page}>
      <PageHeading title="직원" />
      <p className={styles.lead}>직원을 골라 직군과 프로필을 관리해요.</p>
      <div className={styles.stack}>
        <Card>
          <details className={styles.disclosure}>
            <summary>
              새 직원 등록 <span aria-hidden="true">＋</span>
            </summary>
            <p className={styles.muted}>계정 등록일을 기본 소집일로 써요. 직원이 내 프로필에서 바꿀 수 있어요.</p>
            <form
              className={styles.form}
              style={{ marginTop: 12 }}
              noValidate
              onSubmit={(event) =>
                void form.handleSubmit((values) => {
                  register.mutate(values, {
                    onSuccess: ({ effectiveDate }) => {
                      form.reset();
                      notify.success(`직원을 등록했어요. ${effectiveDate}부터 배정에 들어가요.`);
                    },
                    onError: (error) => notify.error(getErrorMessage(error)),
                  });
                })(event)
              }
            >
              <label className={styles.field}>
                이름 · 로그인에 사용
                <input maxLength={30} autoComplete="off" placeholder="홍길동" {...form.register("name")} />
              </label>
              <label className={styles.field}>
                직원 비밀번호
                <PasswordInput
                  maxLength={20}
                  autoComplete="new-password"
                  placeholder="8~20자"
                  {...form.register("password")}
                />
              </label>
              <label className={styles.field}>
                직군
                <select {...form.register("workGroupCode")}>
                  <option value="" disabled>
                    직군 선택
                  </option>
                  {data.workGroups.map((group) => (
                    <option key={group.code} value={group.code}>
                      {group.label}
                    </option>
                  ))}
                </select>
              </label>
              {firstError && (
                <p className={styles.danger} role="alert">
                  {firstError}
                </p>
              )}
              <Button type="submit" disabled={register.isPending}>
                직원 등록
              </Button>
            </form>
          </details>
        </Card>
        <ul className={employeeStyles.grid} style={{ marginTop: 0 }}>
          {data.employees.map((employee) => (
            <li key={employee.id}>
              <AppLink
                className={employeeStyles.card}
                href={`/admin/employees/${employee.id}`}
                aria-label={`${employee.name} 직원 관리`}
              >
                <Avatar
                  employeeId={employee.id}
                  name={employee.name}
                  photoVersion={employee.photoVersion}
                  className={employeeStyles.cardAvatar}
                />
                <span className={employeeStyles.cardBody}>
                  <strong>
                    {employee.name}
                    {employee.excludedByAdmin && <small className={styles.muted}> · 제외</small>}
                  </strong>
                  <span className={employeeStyles.group}>{employee.workGroupName}</span>
                  <span className={employeeStyles.rank}>
                    <RankInsignia rank={employee.serviceStatus.rank} label={employee.serviceStatus.rankLabel} />
                    {employee.serviceStatus.rankLabel}
                  </span>
                </span>
              </AppLink>
            </li>
          ))}
          {data.employees.length === 0 && <li className={styles.muted}>등록된 직원이 없어요.</li>}
        </ul>
      </div>
    </div>
  );
}
