import {
  equippedWeapon,
  fullName,
  infectionClock,
  infectionStage,
  isSuppressed,
  tooHeavyToTravel,
  type Human,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { WeaponEmblem } from '../../art/WeaponEmblem';
import { duration } from '../../format';
import type { HeartState } from '../../heartbeat';
import { INFECTION_STAGE_LABEL } from '../../labels';
import { CardWeapon } from './CardWeapon';
import { ColourTag } from './ColourTag';
import { Heartbeat } from './Heartbeat';
import { heartState } from './heartState';
import { QuickStats } from './QuickStats';
import { RestButton } from './RestButton';
import { SurvivorStatus } from './SurvivorStatus';
import { Thumbnail } from './Thumbnail';

// Full class names so Tailwind can find them.
const LOOK: Record<HeartState, string> = {
  fighting: 'is-fighting',
  infected: 'is-infected',
  resting: 'is-resting',
  steady: '',
};

/**
 * A survivor in the crew strip: their weapon (or picture) on the colour of
 * the state they're in, their heartbeat, what they're doing, the
 * weapon they have equipped (with its durability) and their four vital stats, with Rest beside their name. On a phone, just their name and the stat in the worst shape.
 * Click it for their sheet, with everything else.
 */
export function SurvivorCard({ human, compact = false }: { human: Human; compact?: boolean }) {
  const game = useGameStore((s) => s.game);
  const rests = useGameStore((s) => s.rests);
  const openSurvivor = useGameStore((s) => s.openSurvivor);
  const heavy = tooHeavyToTravel(human); // over-encumbered: can't travel
  const state = heartState(game, rests, human);
  const clock = infectionClock(human, game.turnsElapsed);
  const stage = infectionStage(human, game.turnsElapsed);
  const weapon = equippedWeapon(human)?.item ?? null;
  const points = human.stats.skillPoints;

  return (
    <article className={`crew-card ${LOOK[state]}`} aria-label={fullName(human)}>
      {/* The button fills the card from behind; nothing else in it takes clicks. */}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={fullName(human)}
        title={fullName(human)}
        onClick={() => openSurvivor(human.id)}
        className="absolute inset-0 z-1"
      />
      <span className="crew-emblem pointer-events-none relative">
        {human.thumbnail ? (
          <Thumbnail url={human.thumbnail} large />
        ) : (
          <WeaponEmblem item={weapon} />
        )}
      </span>
      {points > 0 && (
        <span
          className="pointer-events-none absolute top-0 left-0 z-2 bg-warn px-1.5 pb-0.5 text-xs font-extrabold text-accent-ink"
          title="Skill points to spend"
        >
          +{points}
          <span className="sr-only"> skill points to spend</span>
        </span>
      )}
      {compact ? (
        <div className="pointer-events-none relative z-2 grid min-w-0 grid-cols-1 content-center justify-items-center px-1 py-1 text-center">
          <h3
            className={`flex max-w-full items-center gap-1 truncate text-base ${heavy ? 'text-warn' : ''}`}
            title={heavy ?? undefined}
          >
            {!human.thumbnail && <ColourTag tag={human.colourTag} />}
            <span className="truncate">{human.info.firstName}</span>
          </h3>
          <QuickStats human={human} single />
          <span className="sr-only">
            <SurvivorStatus humanId={human.id} />
          </span>
        </div>
      ) : (
        <div className="pointer-events-none relative z-2 grid min-w-0 grid-cols-1 content-center gap-0.5 py-1.5 pr-2 pl-1">
          <div className="flex items-center gap-2">
            <h3
              className={`flex min-w-0 items-center gap-1 text-lg ${heavy ? 'text-warn' : ''}`}
              title={heavy ?? undefined}
            >
              {!human.thumbnail && <ColourTag tag={human.colourTag} />}
              <span className="truncate">{human.info.firstName}</span>
            </h3>
            <span className="min-w-8 flex-1">
              <Heartbeat human={human} state={state} />
            </span>
            <RestButton humanId={human.id} small />
          </div>
          <p className="truncate text-sm">
            {clock && stage && state === 'infected' ? (
              <span className="text-infection" data-testid="card-infection">
                {INFECTION_STAGE_LABEL[stage]}
                {isSuppressed(human) && ', paused'}, {duration(Math.max(0, clock.turnsLeft))} left
                <span className="sr-only">
                  . <SurvivorStatus humanId={human.id} />
                </span>
              </span>
            ) : (
              <SurvivorStatus humanId={human.id} />
            )}
          </p>
          <CardWeapon human={human} />
          <QuickStats human={human} />
        </div>
      )}
    </article>
  );
}
