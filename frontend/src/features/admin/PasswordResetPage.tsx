import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Card } from "@/shared/ui/Card";
import { PageHeading } from "@/shared/ui/PageHeading";

import { adminEmployeesQueryOptions } from "./api";
import { TemporaryPasswordReset } from "./TemporaryPasswordReset";
import styles from "./Admin.module.css";

export function PasswordResetPage() {
  const { data } = useSuspenseQuery(adminEmployeesQueryOptions);
  const [employeeId, setEmployeeId] = useState<number>();
  const selected = data.employees.find((employee) => employee.id === employeeId);

  return (
    <div className={styles.page}>
      <PageHeading title="비밀번호 초기화" />
      <p className={styles.lead}>
        비밀번호를 잊은 직원에게 임시 비밀번호를 만들어줘요. 다른 기기의 자동 로그인은 풀려요. 임시 비밀번호를 알려주고
        내 프로필에서 바꾸게 해주세요.
      </p>
      <div className={styles.stack}>
        <Card>
          <label className={styles.field}>
            직원
            <select
              value={employeeId ?? ""}
              onChange={(event) => {
                setEmployeeId(Number(event.target.value));
              }}
            >
              <option value="" disabled>
                직원 선택
              </option>
              {data.employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                  {employee.excludedByAdmin ? " · 제외" : ""}
                </option>
              ))}
            </select>
          </label>
          {selected && <TemporaryPasswordReset key={selected.id} employeeId={selected.id} name={selected.name} />}
        </Card>
      </div>
    </div>
  );
}
