import { useSuspenseQuery } from "@tanstack/react-query";

import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";
import { PageHeading } from "@/shared/ui/PageHeading";

import { employeesQueryOptions } from "./api";
import styles from "./Employees.module.css";
import { RankInsignia } from "./RankInsignia";

export function EmployeesPage() {
  const { data: employees } = useSuspenseQuery(employeesQueryOptions);
  return (
    <div className={styles.page}>
      <PageHeading title="직원 프로필" />
      <p className={styles.lead}>함께 일하는 사람들의 담당 업무와 복무 현황을 볼 수 있어요.</p>
      {employees.length === 0 ? (
        <p className={styles.empty}>등록된 직원이 없어요.</p>
      ) : (
        <ul className={styles.grid}>
          {employees.map((employee) => (
            <li key={employee.id}>
              <AppLink
                className={styles.card}
                href={`/employees/${employee.id}`}
                aria-label={`${employee.name} 프로필 보기`}
              >
                <Avatar
                  employeeId={employee.id}
                  name={employee.name}
                  photoVersion={employee.photoVersion}
                  className={styles.cardAvatar}
                />
                <span className={styles.cardBody}>
                  <strong>{employee.name}</strong>
                  <span className={styles.group}>{employee.workGroupName}</span>
                  <span className={styles.rank}>
                    <RankInsignia rank={employee.serviceStatus.rank} label={employee.serviceStatus.rankLabel} />
                    {employee.serviceStatus.rankLabel}
                  </span>
                </span>
                <span className={styles.chips}>
                  {employee.activityNames.length === 0 ? (
                    <small>아직 등록된 담당 업무가 없어요.</small>
                  ) : (
                    employee.activityNames.map((activity) => <span key={activity}>{activity}</span>)
                  )}
                </span>
              </AppLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
