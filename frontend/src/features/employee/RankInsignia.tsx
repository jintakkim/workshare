import type { ServiceRank } from "./api";

const STRIPES: Record<ServiceRank, number> = { PRIVATE: 1, PRIVATE_FIRST_CLASS: 2, CORPORAL: 3, SERGEANT: 4 };

export function RankInsignia({ rank, label }: { rank: ServiceRank; label: string }) {
  return (
    <svg viewBox="0 0 16 22" width="12" height="17" role="img" aria-label={`${label} 계급장`} fill="currentColor">
      {Array.from({ length: STRIPES[rank] }, (_, stripe) => (
        <rect key={stripe} x="1" y={1 + stripe * 5} width="14" height="3" rx="1" />
      ))}
    </svg>
  );
}
