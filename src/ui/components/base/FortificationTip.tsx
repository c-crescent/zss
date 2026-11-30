import { BASE_RULES } from '@/content';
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
        Attacks hit the base’s own fortification first (that loss stays), then the defenders, then
        their weapons. Each survivor fortifying adds {BASE_RULES.fortifyPerTurn} a turn.
      </p>
    </div>
  );
}
