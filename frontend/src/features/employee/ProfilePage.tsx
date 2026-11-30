import { useSuspenseQuery } from "@tanstack/react-query";
import { useRef, type ChangeEvent, type ReactNode } from "react";

import { getErrorMessage } from "@/shared/api";
import { MAX_UPLOAD_BYTES, shrinkPhoto } from "@/shared/lib/image";
import { useGoBack } from "@/shared/lib/useGoBack";
import { PushSettings } from "@/features/notification/PushSettings";
import { AppLink } from "@/shared/ui/AppLink";
import { Avatar } from "@/shared/ui/Avatar";
import { Card } from "@/shared/ui/Card";
import { notify } from "@/shared/ui/notify";

import { profileQueryOptions, useSavePhoto } from "./api";
import { Messages } from "./Messages";
import styles from "./Profile.module.css";
import { PasswordSheet, ServicePeriodSheet } from "./ProfileForms";
import { RankInsignia } from "./RankInsignia";
import { ServiceProgress } from "./ServiceProgress";

const PHOTO_TYPES = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif";

interface ProfilePageProps {
  employeeId: number;
  backHref?: string;
  // The administrator's employee page adds its management cards below the profile.
  management?: ReactNode;
}

export function ProfilePage({ employeeId, backHref = "/employees", management }: ProfilePageProps) {
  const { data: profile } = useSuspenseQuery(profileQueryOptions(employeeId));
  const { employee } = profile;
  const goBack = useGoBack(backHref);

  return (
    <div className={styles.page}>
      <AppLink
        className={styles.back}
        href={backHref}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          goBack();
        }}
      >
        ← 뒤로
      </AppLink>
      <div className={styles.layout}>
        <Card className={styles.summary}>
          <div className={styles.avatarFrame}>
            <Avatar
              employeeId={employee.id}
              name={employee.name}
              photoVersion={employee.photoVersion}
              className={styles.largeAvatar}
              label={employee.photoVersion === null ? undefined : `${employee.name} 프로필 사진`}
            />
            {profile.canEditPhoto && <PhotoButton employeeId={employee.id} />}
          </div>
          <h1>{employee.name}</h1>
          <p className={styles.group}>{employee.workGroupName}</p>
          <p className={styles.rank}>
            <RankInsignia rank={employee.serviceStatus.rank} label={employee.serviceStatus.rankLabel} />
            {employee.serviceStatus.rankLabel}
          </p>
          <p className={styles.meta}>함께한 시작 · {employee.activeFrom}</p>
          {(profile.canChangeServicePeriod || profile.canChangePassword) && (
            <div className={styles.accountActions}>
              {profile.canChangeServicePeriod && <ServicePeriodSheet profile={profile} />}
              {profile.canChangePassword && <PasswordSheet employeeId={employee.id} />}
            </div>
          )}
        </Card>
        <div className={styles.content}>
          <ServiceProgress employee={employee} />
          <Card className={styles.card} aria-labelledby="duties-title">
            <h2 id="duties-title">담당 업무</h2>
            <div className={styles.chips}>
              {employee.activityNames.length === 0 ? (
                <p className={styles.hint}>아직 등록된 담당 업무가 없어요.</p>
              ) : (
                employee.activityNames.map((activity) => <span key={activity}>{activity}</span>)
              )}
            </div>
          </Card>
          <Messages recipientId={employee.id} recipientName={employee.name} canWrite={profile.canWriteMessage} />
          {profile.canChangePassword && <PushSettings />}
          {management}
        </div>
      </div>
    </div>
  );
}

function PhotoButton({ employeeId }: { employeeId: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const save = useSavePhoto(employeeId);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const photo = await shrinkPhoto(file);
    if (photo.size > MAX_UPLOAD_BYTES) {
      notify.error("사진은 15MB 이하의 JPG, PNG 또는 HEIC(HEIF) 파일로 선택해주세요.");
      return;
    }
    save.mutate(photo, {
      onSuccess: () => notify.success("프로필 사진을 바꿨어요."),
      onError: (error) => notify.error(getErrorMessage(error)),
    });
  };

  return (
    <>
      <input ref={inputRef} type="file" accept={PHOTO_TYPES} hidden onChange={(event) => void upload(event)} />
      <button
        type="button"
        className={styles.photoButton}
        aria-label={save.isPending ? "사진을 저장하고 있어요" : "프로필 사진 바꾸기"}
        aria-busy={save.isPending}
        disabled={save.isPending}
        onClick={() => inputRef.current?.click()}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4Z M13.5 6.5l4 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </>
  );
}
