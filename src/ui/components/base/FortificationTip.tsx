import { totalFortification } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { whole } from '../../format';

/** How the base's total fortification adds up, and what attacks do to it. */
export function FortificationTip() {
  const game = useGameStore((s) => s.game);
  const total = totalFortification(game);
  return (
    <div className="space-y-1 tabular-nums">
      <p>= {total.formula}</p>
      <p>
        = {total.working} = {whole(total.result)}
      </p>
      <p className="text-muted">
        Attacks hit the Static Defence first (that loss stays until it’s repaired), then the
        defenders, then their weapons (or, for the unarmed, their health). Build or upgrade a Static
        Defence for 100 a level. With nobody home, raiders take the base, and so does a horde the
        Static Defence can’t stop.
      </p>
    </div>
  );
}
