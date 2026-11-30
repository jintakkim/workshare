import { Dialog } from "radix-ui";

import styles from "./InstallGuideDialog.module.css";
import type { InstallGuide } from "./useInstall";

const STEPS: Record<InstallGuide, string[]> = {
  safari: [
    "주소창 옆 ⋯ 버튼이나 공유 버튼(네모에 위쪽 화살표)을 누른다.",
    '목록에서 "홈 화면에 추가"를 누른다.',
    '오른쪽 위 "추가"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.',
  ],
  chrome: [
    "주소창 오른쪽의 공유 버튼(네모에 위쪽 화살표)을 누른다.",
    '목록에서 "홈 화면에 추가"를 누른다.',
    '오른쪽 위 "추가"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.',
  ],
  other: [
    "브라우저 메뉴에서 공유 버튼(네모에 위쪽 화살표)을 누른다.",
    '목록에서 "홈 화면에 추가"를 누른다.',
    '오른쪽 위 "추가"를 누르고, 홈 화면의 장복인간 아이콘으로 연다.',
  ],
  browser: [
    "브라우저 메뉴(⋮ 또는 ⋯)를 연다.",
    '"앱 설치"나 "홈 화면에 추가"를 누른다.',
    "설치한 장복인간 아이콘으로 연다.",
  ],
};

interface InstallGuideDialogProps {
  open: boolean;
  guide: InstallGuide;
  ios: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InstallGuideDialog({ open, guide, ios, onOpenChange }: InstallGuideDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          <div className={styles.heading}>
            <Dialog.Title>홈 화면에 추가하기</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              ×
            </Dialog.Close>
          </div>
          <ol className={styles.steps}>
            {STEPS[guide].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {ios && <p className={styles.note}>아이폰은 홈 화면에 추가한 앱에서만 휴대폰 알림을 받을 수 있다.</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
