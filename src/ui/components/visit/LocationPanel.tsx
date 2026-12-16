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
  type Human,
} from '@/sim';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { PlaceArt } from '../../art/PlaceArt';
import { StrangerScene } from '../../art/scenes';
import { duration, formatKg, whole } from '../../format';
import { loadTone, type BarTone } from '../../barTone';
import { ZombieDensity } from '../locations/ZombieDensity';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { SickWarning } from './SickWarning';
import { ItemRow } from '../items/ItemRow';
import { TransferButton } from '../items/TransferButton';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { ButtonTip } from '../ButtonTip';
import { Tip } from '../Tip';
import { EncounterSection } from './EncounterSection';
import { LootButton } from './LootButton';
import { NpcSection } from './NpcSection';
import { WhatHappened } from './WhatHappened';
import { SurvivorName } from '../survivors/SurvivorName';

interface LocationPanelProps {
  visit: ActiveVisit;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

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
  const npc = location.hidden.npc;
  const fighting = visit.mission.encounter?.hostile ? 'Under attack!' : 'Horde alerted!';

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      tall
      art={
        npc && !horde ? (
          <StrangerScene attitude={npc.attitude} />
        ) : (
          <>
            <PlaceArt
              type={location.type}
              zombies={location.hidden.zombies}
              alerted={horde}
              big
              seed={location.id}
            />
            {horde && (
              <span aria-hidden className="roar">
                {visit.mission.encounter?.hostile ? 'BLAM' : 'RRRGH'}
              </span>
            )}
          </>
        )
      }
      title={location.name}
      subtitle={`${party.map((h) => h.info.firstName).join(', ')} ${party.length === 1 ? 'is' : 'are'} inside`}
      shout={horde ? fighting : npc ? `${npc.human.info.firstName} is here` : undefined}
      shoutTone={horde || npc?.attitude === 'hostile' ? 'hot' : 'plain'}
      facts={[
        {
          label: 'Zombie density',
          value: <ZombieDensity zombies={location.hidden.zombies} />,
        },
        {
          label: 'Teamwork',
          value: (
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
              <span
                tabIndex={0}
                className="cursor-help underline decoration-dotted underline-offset-3"
                data-testid="teamwork"
              >
                +{whole(team.result)}
              </span>
            </Tip>
          ),
        },
        {
          label: 'Alert chance per item',
          value: (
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
              <span
                tabIndex={0}
                className={`cursor-help underline decoration-dotted underline-offset-3 ${alert.result > 0 ? 'text-warn' : 'text-success'}`}
                data-testid="alert-chance"
              >
                {whole(alert.result)}%
              </span>
            </Tip>
          ),
        },
      ]}
      tabs={[
        { id: 'here', label: horde ? 'Fight' : npc ? 'Who’s here' : 'Items' },
        { id: 'group', label: 'Your group' },
        { id: 'log', label: 'History' },
      ]}
      footer={
        // With the horde alerted nobody can head home yet, so the button becomes
        // "Commit": it just closes the panel (like Close), and the group's choice
        // (fight or flee) plays out when the turn ends.
        horde ? (
          <>
            <p>This plays out when you end the turn.</p>
            <button type="button" onClick={() => onOpenChange(false)} className="btn btn-red">
              Commit
            </button>
          </>
        ) : (
          <>
            <p>{leaveBlocked ?? 'Ending the turn keeps them inside.'}</p>
            <ButtonTip
              content={
                leaveBlocked ?? `Head home: ${duration(location.distance)} back to the base.`
              }
              disabled={leaveBlocked !== null}
            >
              <button
                type="button"
                disabled={leaveBlocked !== null}
                onClick={() => {
                  leave(location.id);
                  onOpenChange(false);
                }}
                className="btn"
              >
                <Icon name="home" />
                Return home
              </button>
            </ButtonTip>
          </>
        )
      }
    >
      {(shows) => (
        <>
          {shows('here') && (
            <>
              <EncounterSection visit={visit} />
              <NpcSection visit={visit} />
            </>
          )}
          <div className="mt-6 grid gap-x-8 gap-y-5 first:mt-0 min-[1000px]:grid-cols-2">
            {shows('here') && (
              <div className="min-w-0">
                {/* (beside the threat itself once they're alerted) */}
                {!horde && traitsOf(location).length > 0 && (
                  <SheetSection title="This horde">
                    <HordeTraitChips traits={traitsOf(location)} />
                  </SheetSection>
                )}
                {/* What's here */}
                <SheetSection title="Items here">
                  {location.hidden.items.length === 0 ? (
                    <p className="text-muted">Nothing left.</p>
                  ) : (
                    <ul className="rows" aria-label="Location items">
                      {sortInventory(location.hidden.items).map(({ stack, index }) => (
                        <ItemRow
                          key={stackKey(stack, index)}
                          stack={stack}
                          action={<LootButton visit={visit} stack={stack} stackIndex={index} />}
                        />
                      ))}
                    </ul>
                  )}
                </SheetSection>
              </div>
            )}
            {(shows('group') || shows('log')) && (
              <div className="min-w-0">
                {shows('group') && (
                  <SheetSection
                    title="Your group"
                    meta={`${party.length} survivor${party.length === 1 ? '' : 's'}`}
                  >
                    <ul className="space-y-4">
                      {party.map((h) => (
                        <GroupMember key={h.id} human={h} now={game.turnsElapsed} />
                      ))}
                    </ul>
                  </SheetSection>
                )}
                {shows('log') && <WhatHappened game={game} locationId={location.id} />}
              </div>
            )}
          </div>
        </>
      )}
    </PopupPanel>
  );
}

// Full class names so Tailwind can find them.
const LOAD_FILL: Record<BarTone, string> = { ok: 'bg-ink', warn: 'bg-warn', danger: 'bg-danger' };

/** One of the group: their health, how loaded they are, and what they carry. */
function GroupMember({ human, now }: { human: Human; now: number }) {
  const load = carriedWeight(human);
  const limit = encumbranceCapacity(human);
  return (
    <li aria-label={fullName(human)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-lg font-extrabold">
          <SurvivorName human={human} />
        </span>
        <span className="text-sm text-muted tabular-nums">
          Health {whole(human.stats.health)}/{statMax(human, 'health')}, Trauma{' '}
          {whole(human.stats.trauma)}/{statMax(human, 'trauma')}
        </span>
      </div>
      <div className="flex items-center gap-3 text-sm tabular-nums">
        <div aria-hidden className="meter flex-1">
          <span
            className={LOAD_FILL[loadTone(load, limit)]}
            style={{ width: `${Math.min(100, (load / limit) * 100)}%` }}
          />
        </div>
        <span data-testid={`load-${human.id}`}>
          <span className="sr-only">Encumbrance </span>
          {formatKg(load)}/{formatKg(limit)}
        </span>
      </div>
      <SickWarning human={human} now={now} />
      {human.inventory.length === 0 ? (
        <p className="mt-1 text-sm text-muted">Carrying nothing.</p>
      ) : (
        <ul className="mt-2 rows" aria-label={`${fullName(human)}'s items`}>
          {sortInventory(human.inventory).map(({ stack, index }) => (
            <ItemRow
              key={stackKey(stack, index)}
              stack={stack}
              usableBy={{ humanId: human.id, stackIndex: index }}
              action={<TransferButton humanId={human.id} stack={stack} stackIndex={index} />}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
