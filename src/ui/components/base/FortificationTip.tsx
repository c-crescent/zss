import { totalFortification } from '@/sim';
import { useGameStore } from '@/store/gameStore';

/** How the base's total fortification adds up, and what attacks do to it. */
export function FortificationTip() {
  const game = useGameStore((s) => s.game);
  const total = totalFortification(game);
  return (
    <div className="space-y-1 tabular-nums">
      <p>= {total.formula}</p>
      <p>
        = {total.working} = {total.result}
      </p>
      <p className="text-muted">
        Attacks hit the Static Defence first (that loss stays until it’s repaired), then the
        defenders, then their weapons. Build or upgrade a Static Defence for 100 a level.
      </p>
    </div>
  );
}
