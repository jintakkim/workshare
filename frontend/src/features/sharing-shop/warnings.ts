export interface StaffingWarning {
  shift: "오전" | "오후" | undefined;
  title: string;
  detail: string | undefined;
}

const WARNING_PATTERN = /^(오전|오후)?\s*([^:]+?)\s*:\s*(.+)$/;

// Server warnings read "오전 기계실 인원 부족: 상주할 직원이 없습니다."; the shift and title are shown apart.
export function parseWarning(text: string): StaffingWarning {
  const match = WARNING_PATTERN.exec(text);
  if (!match?.[2] || !match[3]) return { shift: undefined, title: text, detail: undefined };
  return { shift: match[1] as StaffingWarning["shift"], title: match[2], detail: match[3] };
}
