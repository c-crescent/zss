import { ZOMBIE_TIERS, type ZombieTierId } from '@/content';
import { hordeThreat } from '@/sim';
import { ZOMBIE_TONE } from '../../zombieTone';
import { Tip } from '../Tip';

/**
 * A revealed zombie density ("Many"), in its colour. Hover or focus it for
 * the strength of the horde that would come out (its starting threat) and
 * how that's worked out. Used on the location card and the location panel.
 */
export function ZombieDensity({ zombies }: { zombies: ZombieTierId }) {
  const threat = hordeThreat(zombies);
  return (
    <Tip
      content={
        <div className="space-y-0.5 tabular-nums">
          <p className="font-extrabold">Horde strength: {threat.result}</p>
          <p className="text-muted">= {threat.formula}</p>
          <p className="text-muted">= {threat.working}</p>
        </div>
      }
    >
      <span
        tabIndex={0}
        className={`cursor-help underline decoration-dotted underline-offset-2 ${ZOMBIE_TONE[zombies]}`}
        aria-label={`${ZOMBIE_TIERS[zombies].name}, horde strength ${threat.result}`}
      >
        {ZOMBIE_TIERS[zombies].name}
      </span>
    </Tip>
  );
}
