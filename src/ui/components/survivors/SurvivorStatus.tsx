import type { HumanId } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { statusText, type StatusTone } from './statusText';

// Full class names so Tailwind can find them.
const TONE: Record<StatusTone, string> = {
  base: 'text-muted',
  assigned: 'text-warn',
  mission: 'text-warn',
  building: 'text-success',
  resting: 'text-rest',
};

/** Where a survivor is and what they're doing, in one line (see statusText). */
export function SurvivorStatus({
  humanId,
  plain = false,
}: {
  humanId: HumanId;
  /** In the colour of whatever it's on. */
  plain?: boolean;
}) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const resting = useGameStore((s) => s.rests.includes(humanId));
  const { title, detail, tone } = statusText(game, orders, resting, humanId);
  return (
    <span
      className={plain ? undefined : TONE[tone]}
      data-testid={plain ? undefined : 'survivor-status'}
    >
      {title}
      {detail && `, ${detail}`}
    </span>
  );
}
