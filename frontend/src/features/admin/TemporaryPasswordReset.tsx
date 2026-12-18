import { useState } from "react";

import { getErrorMessage } from "@/shared/api";
import { Button } from "@/shared/ui/Button";
import { notify } from "@/shared/ui/notify";

import { useCreateTemporaryPassword } from "./api";
import styles from "./Admin.module.css";

export function TemporaryPasswordReset({ employeeId, name }: { employeeId: number; name: string }) {
  const createTemporaryPassword = useCreateTemporaryPassword(employeeId);
  const [temporaryPassword, setTemporaryPassword] = useState<string>();

  return (
    <>
      <Button
        variant="secondary"
        style={{ marginTop: 12 }}
        disabled={createTemporaryPassword.isPending}
        onClick={() => {
          if (
            !window.confirm(
              `${name} 님의 비밀번호를 임시 비밀번호로 바꿀까요? 지금 비밀번호로는 더 로그인할 수 없어요.`,
            )
          )
            return;
          createTemporaryPassword.mutate(undefined, {
            onSuccess: ({ password }) => {
              setTemporaryPassword(password);
              notify.success("임시 비밀번호로 바꿨어요.");
            },
            onError: (error) => notify.error(getErrorMessage(error)),
          });
        }}
      >
        임시 비밀번호 만들기
      </Button>
      {temporaryPassword && (
        <div className={styles.temporaryPassword} role="status" aria-label={`${name} 님의 임시 비밀번호`}>
          <strong>{temporaryPassword}</strong>
          <Button
            variant="secondary"
            onClick={() => {
              navigator.clipboard.writeText(temporaryPassword).then(
                () => notify.success("임시 비밀번호를 복사했어요."),
                () => notify.error("복사하지 못했어요. 직접 적어서 알려주세요."),
              );
            }}
          >
            복사
          </Button>
        </div>
      )}
    </>
  );
}
