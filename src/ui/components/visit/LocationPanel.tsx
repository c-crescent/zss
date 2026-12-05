import {
  alertChance,
  canLeave,
  carriedWeight,
  encumbranceCapacity,
  foeAt,
  fullName,
  statMax,
  teamwork,
  traitsOf,
  type ActiveVisit,
} from '@/sim';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { useGameStore } from '@/store/gameStore';
import { duration, formatKg, whole } from '../../format';
import { loadTone, type BarTone } from '../../barTone';
import { STAT_LABEL } from '../../labels';
import { ZombieDensity } from '../locations/ZombieDensity';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { SickWarning } from './SickWarning';
import { ItemRow } from '../items/ItemRow';
import { TransferButton } from '../items/TransferButton';
import { PopupPanel } from '../PopupPanel';
import { Tip } from '../Tip';
import { EncounterSection } from './EncounterSection';
import { LootButton } from './LootButton';
import { NpcSection } from './NpcSection';
import { SurvivorName } from '../survivors/SurvivorName';

interface LocationPanelProps {
  visit: ActiveVisit;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Text colour for a survivor's load, matching the encumbrance bar. */
const LOAD_TEXT: Record<BarTone, string> = {
  ok: 'text-muted',
  warn: 'text-warn',
  danger: 'text-danger',
};

const TONE = {
  info: 'text-muted',
  success: 'text-success',
  warn: 'text-warn',
  danger: 'text-danger',
} as const;

/**
 * The pop-up panel for a location your survivors are visiting: what's
 * there, taking items (and the chance of alerting the horde), the horde if
 * it's alerted, any other survivor here (who may join), your group's
 * inventories, and recent events here.
 */
export function LocationPanel({ visit, open, onOpenChange }: LocationPanelProps) {
  const game = useGameStore((s) => s.game);
  const leave = useGameStore((s) => s.leave);
  const { location, party } = visit;
  const alert = alertChance(
    location.hidden.zombies,
    party,
    game.turnsElapsed,
    foeAt(game, location),
  );
  const team = teamwork(party);
  const leaveBlocked = canLeave(game, location.id);
  const horde = visit.mission.encounter !== undefined;
  const events = game.log
    .filter((e) => e.locationId === location.id)
    .slice(-8)
    .reverse();

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      title={location.name}
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>
            Zombie density: <ZombieDensity zombies={location.hidden.zombies} />{' '}
            <HordeTraitChips traits={traitsOf(location)} />
          </span>
          <Tip
            content={
              <div className="space-y-0.5 tabular-nums">
                <p>= {alert.formula}</p>
                <p>
                  = {alert.working} = {whole(alert.result)}%
                </p>
              </div>
            }
          >
            <span tabIndex={0} className="cursor-help underline decoration-dotted">
              Chance to alert the horde per item taken:{' '}
              <span className="text-ink" data-testid="alert-chance">
                {whole(alert.result)}%
              </span>
            </span>
          </Tip>
          <Tip
            content={
              <div className="space-y-0.5 tabular-nums">
                <p>{team.formula}</p>
                <p>
                  = {team.working} = {whole(team.result)}
                </p>
                <p className="text-muted">
                  Adds to fighting and fleeing, and lowers the chance of alerting the horde.
                </p>
              </div>
            }
          >
            <span tabIndex={0} className="cursor-help underline decoration-dotted">
              Teamwork:{' '}
              <span className="text-success" data-testid="teamwork">
                +{whole(team.result)}
              </span>
            </span>
          </Tip>
        </span>
      }
      footer={
        // With the horde alerted nobody can head home yet, so the button becomes
        // "Commit": it just closes the panel (like Close), and the group's choice
        // (fight or flee) plays out when the turn ends.
        horde ? (
          <Tip content="Commit to your choice: close this panel. Fight or flee plays out when you end the turn.">
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="rounded bg-blood px-3 py-1 text-sm font-medium text-ink hover:opacity-90"
              >
                Commit
              </button>
            </span>
          </Tip>
        ) : (
          <Tip
            content={leaveBlocked ?? `Head home: ${duration(location.distance)} back to the base.`}
          >
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={leaveBlocked !== null}
                onClick={() => {
                  leave(location.id);
                  onOpenChange(false);
                }}
                className="rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Return home
              </button>
            </span>
          </Tip>
        )
      }
    >
      <div className="space-y-4">
        <EncounterSection visit={visit} />
        <NpcSection visit={visit} />

        <div className="grid gap-4 md:grid-cols-2">
          {/* What's here */}
          <section aria-label="Items here">
            <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Items here</h3>
            {location.hidden.items.length === 0 ? (
              <p className="text-sm text-faint">Nothing left.</p>
            ) : (
              <ul className="space-y-1" aria-label="Location items">
                {sortInventory(location.hidden.items).map(({ stack, index }) => (
                  <ItemRow
                    key={stackKey(stack, index)}
                    stack={stack}
                    action={<LootButton visit={visit} stack={stack} stackIndex={index} />}
                  />
                ))}
              </ul>
            )}
          </section>

          {/* Your group */}
          <section aria-label="Your group">
            <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">
              Your group ({party.length})
            </h3>
            <ul className="space-y-3">
              {party.map((h) => (
                <li key={h.id} aria-label={fullName(h)} className="rounded border border-line p-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      <SurvivorName human={h} />
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      HP {whole(h.stats.health)}/{statMax(h, 'health')} · Trauma{' '}
                      {whole(h.stats.trauma)}/{statMax(h, 'trauma')} ·{' '}
                      <span
                        className={LOAD_TEXT[loadTone(carriedWeight(h), encumbranceCapacity(h))]}
                        data-testid={`load-${h.id}`}
                      >
                        {STAT_LABEL.encumbrance} {formatKg(carriedWeight(h))}/
                        {formatKg(encumbranceCapacity(h))}
                      </span>
                    </span>
                  </div>
                  <SickWarning human={h} now={game.turnsElapsed} />
                  {h.inventory.length === 0 ? (
                    <p className="mt-1 text-xs text-faint">Carrying nothing.</p>
                  ) : (
                    <ul className="mt-1 space-y-0.5" aria-label={`${fullName(h)}'s items`}>
                      {sortInventory(h.inventory).map(({ stack, index }) => (
                        <ItemRow
                          key={stackKey(stack, index)}
                          stack={stack}
                          compact
                          showWeight
                          usableBy={{ humanId: h.id, stackIndex: index }}
                          action={
                            <TransferButton humanId={h.id} stack={stack} stackIndex={index} />
                          }
                        />
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {events.length > 0 && (
          <section aria-label="What happened here">
            <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">What happened here</h3>
            <ul className="space-y-0.5 text-sm">
              {events.map((e, i) => (
                <li key={`${e.turn}-${i}`} className={TONE[e.tone]}>
                  {e.message}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PopupPanel>
  );
}
