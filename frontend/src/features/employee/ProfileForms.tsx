import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getErrorMessage } from "@/shared/api";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Button } from "@/shared/ui/Button";
import { notify } from "@/shared/ui/notify";
import { PasswordInput } from "@/shared/ui/PasswordInput";

import { useChangePassword, useChangeServicePeriod, type Profile } from "./api";
import styles from "./Profile.module.css";
import { calculateServiceEndDate } from "./serviceEnd";

export function ServicePeriodSheet({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const save = useChangeServicePeriod(profile.employee.id);
  const { register, handleSubmit, setValue, reset } = useForm({
    defaultValues: {
      serviceStartDate: profile.employee.activeFrom,
      serviceEndDate: profile.employee.serviceStatus.serviceEndDate,
    },
  });
  const startField = register("serviceStartDate", {
    onChange: (event: { target: HTMLInputElement }) => {
      if (event.target.value) setValue("serviceEndDate", calculateServiceEndDate(event.target.value));
    },
  });

  return (
    <BottomSheet
      title="복무 기간"
      open={open}
      onOpenChange={(next) => {
        // Each opening starts from the saved dates, not from an edit that was closed without saving.
        if (next)
          reset({
            serviceStartDate: profile.employee.activeFrom,
            serviceEndDate: profile.employee.serviceStatus.serviceEndDate,
          });
        setOpen(next);
      }}
      trigger={<Button variant="secondary">복무 기간 수정</Button>}
    >
      <form
        className={styles.form}
        onSubmit={(event) =>
          void handleSubmit((values) => {
            save.mutate(
              { serviceStartDate: values.serviceStartDate, serviceEndDate: values.serviceEndDate || null },
              {
                onSuccess: () => {
                  setOpen(false);
                  notify.success("복무 기간을 저장했어요.");
                },
                onError: (error) => notify.error(getErrorMessage(error)),
              },
            );
          })(event)
        }
      >
        <label>
          소집일 <small>첫 복무일</small>
          <input type="date" max={profile.today} required {...startField} />
        </label>
        <label>
          소집해제일
          <input type="date" min={profile.today} {...register("serviceEndDate")} />
        </label>
        <p className={styles.hint}>
          소집일을 고르면 21개월 기준 소집해제일이 채워져요. 실제 날짜가 다르면 고쳐서 저장하세요.
        </p>
        <Button type="submit" disabled={save.isPending}>
          복무 기간 저장
        </Button>
      </form>
    </BottomSheet>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "현재 비밀번호를 입력해주세요."),
    newPassword: z
      .string()
      .regex(/^[A-Za-z0-9!@#$%_-]{8,20}$/, "8~20자의 영문, 숫자, 특수문자 !@#$%_-로 입력해주세요."),
    confirmation: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmation, {
    error: "새 비밀번호가 서로 달라요.",
    path: ["confirmation"],
  });

export function PasswordSheet({ employeeId }: { employeeId: number }) {
  const [open, setOpen] = useState(false);
  const change = useChangePassword(employeeId);
  const { register, handleSubmit, reset, formState } = useForm({ resolver: zodResolver(passwordSchema) });
  const firstError = Object.values(formState.errors)[0]?.message;

  return (
    <BottomSheet
      title="비밀번호 변경"
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        setOpen(next);
      }}
      trigger={<Button variant="secondary">비밀번호 변경</Button>}
    >
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) =>
          void handleSubmit((values) => {
            change.mutate(values, {
              onSuccess: () => {
                reset();
                setOpen(false);
                notify.success("비밀번호를 바꿨어요.");
              },
              onError: (error) => notify.error(getErrorMessage(error)),
            });
          })(event)
        }
      >
        <label>
          현재 비밀번호
          <PasswordInput autoComplete="current-password" {...register("currentPassword")} />
        </label>
        <label>
          새 비밀번호
          <PasswordInput autoComplete="new-password" maxLength={20} {...register("newPassword")} />
        </label>
        <label>
          새 비밀번호 확인
          <PasswordInput autoComplete="new-password" maxLength={20} {...register("confirmation")} />
        </label>
        <p className={firstError ? styles.error : styles.hint} role={firstError ? "alert" : undefined}>
          {firstError ?? "8~20자의 영문, 숫자, 특수문자 !@#$%_-를 쓸 수 있어요."}
        </p>
        <Button type="submit" disabled={change.isPending}>
          비밀번호 변경
        </Button>
      </form>
    </BottomSheet>
  );
}
