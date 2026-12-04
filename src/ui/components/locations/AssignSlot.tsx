import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { MISSION_KINDS, type MissionKindDef, type MissionKindId } from '@/content';
import {
  assignedTo,
  canSendMission,
  fullName,
  humansOnMissions,
  isSlotFull,
  drivingCheck,
  missionSchedule,
  sortForJob,
  tooHeavyToTravel,
  totalTurns,
  type Location,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration, whole } from '../../format';
import { Tip } from '../Tip';
import { BusyMark } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';

interface AssignSlotProps {
  location: Location;
  kind: MissionKindId;
}

/**
 * One mission slot on a location (e.g. "Scout"): shows who is assigned this
 * turn, and a + button to pick a survivor from a list.
 *
 * The + is removed once there's nothing more to do here: the location has
 * been scouted, or the slot already has as many survivors as it can take.
 * It's shown disabled when the mission isn't possible right now (e.g. not
 * available yet, or already under way). The tooltip always says why.
 */
export function AssignSlot({ location, kind }: AssignSlotProps) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const assign = useGameStore((s) => s.assign);
  const unassign = useGameStore((s) => s.unassign);
  const [error, setError] = useState<string | null>(null);

  const def: MissionKindDef = MISSION_KINDS[kind];
  const blocked = canSendMission(game, location.id, kind);
  const assigned = assignedTo(orders, location.id, kind);
  // The group set up so far drives both ways if it can (decided again as each leg starts).
  const group = game.humans.filter((h) => assigned.includes(h.id));
  const driving = drivingCheck(group, game);
  const schedule = missionSchedule(kind, location.distance, {
    outboundByVehicle: driving.drives,
    returnByVehicle: driving.drives,
  });
  const full = isSlotFull(orders, location.id, kind);
  const showPlus = !(kind === 'scout' && location.scouted) && !full;
  const away = humansOnMissions(game);
  // Free survivors first, then the best at the job's skill; busy ones stay pickable (marked *).
  const available = sortForJob(
    game,
    orders,
    game.humans.filter((h) => !away.has(h.id) && !assigned.includes(h.id)),
    def.skill,
    rests,
  );

  const tryAssign = (humanId: string) => {
    setError(assign(humanId, location.id, kind));
  };

  const plus = (
    <button
      type="button"
      disabled={blocked !== null}
      aria-label={`Add survivor to ${def.name.toLowerCase()} ${location.name}`}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-accent text-lg leading-none text-accent transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
    >
      +
    </button>
  );

  return (
    <div className="rounded border border-line bg-raised/40 p-2" data-testid={`slot-${kind}`}>
      {/* Top-aligned, so the + sits at the same height in every slot however many lines the label wraps to. */}
      <div className="flex items-start gap-2">
        <Tip
          content={
            <>
              <p>{def.description}</p>
              {def.maxSurvivors !== null && (
                <p className="mt-1 text-muted">
                  Takes {def.maxSurvivors} survivor{def.maxSurvivors === 1 ? '' : 's'}.
                </p>
              )}
              {def.available && (
                <p className="mt-1 text-muted tabular-nums">
                  {schedule.onSite === null
                    ? `${duration(schedule.outbound)} each way; stay as long as you like.`
                    : `${duration(schedule.outbound)} there + ${duration(schedule.onSite)} on site + ${duration(schedule.return)} back = ${duration(totalTurns(schedule) ?? 0)}`}
                </p>
              )}
              {driving.vehicles > 0 && (
                <p className={`mt-1 tabular-nums ${driving.drives ? 'text-success' : 'text-warn'}`}>
                  {driving.drives
                    ? `By vehicle: half the travel time. Uses ${driving.needed} durability per turn travelling (${whole(driving.durability)} left).`
                    : `Not driving: the vehicles have ${whole(driving.durability)} durability, and the group needs ${driving.needed}.`}
                </p>
              )}
              {blocked && <p className="mt-1 text-warn">{blocked}</p>}
            </>
          }
        >
          <span tabIndex={0} className="min-h-7 flex-1 cursor-help py-1 text-sm leading-5">
            {def.name}{' '}
            <span className="text-xs text-muted">
              {!def.available
                ? '· coming soon'
                : schedule.onSite === null
                  ? `· ${duration(schedule.outbound)} each way`
                  : `· ${duration(totalTurns(schedule) ?? 0)}`}
              {driving.drives && ' · 🚗 by vehicle'}
            </span>
          </span>
        </Tip>

        {!showPlus ? null : blocked ? (
          plus
        ) : (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>{plus}</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={4}
                align="end"
                className="z-50 min-w-44 rounded border border-line bg-raised p-1 text-sm shadow-lg shadow-scrim/40"
              >
                {available.length === 0 ? (
                  <div className="px-2 py-1 text-faint">Nobody available</div>
                ) : (
                  available.map(({ human: h, free, resting }) => {
                    // Carrying too much: listed, but can't be picked until they drop something.
                    const heavy = tooHeavyToTravel(h);
                    return (
                      <DropdownMenu.Item
                        key={h.id}
                        disabled={heavy !== null}
                        title={heavy ?? undefined}
                        onSelect={() => tryAssign(h.id)}
                        className={`rounded px-2 py-1 outline-none data-highlighted:bg-accent data-highlighted:text-accent-ink ${heavy ? 'text-warn' : 'cursor-pointer'}`}
                      >
                        <SurvivorName human={h} />
                        {!free && <BusyMark resting={resting} />}
                        {heavy && <span className="ml-1 text-xs">(too heavy)</span>}
                      </DropdownMenu.Item>
                    );
                  })
                )}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>

      {assigned.length > 0 && (
        <ul
          className="mt-2 flex flex-wrap gap-1"
          aria-label={`Assigned to ${def.name.toLowerCase()}`}
        >
          {assigned.map((id) => {
            const human = game.humans.find((h) => h.id === id);
            if (!human) return null;
            return (
              <li
                key={id}
                className="flex items-center gap-1 rounded-full bg-accent/20 py-0.5 pr-1 pl-2 text-xs text-ink"
              >
                <SurvivorName human={human} />
                <button
                  type="button"
                  onClick={() => unassign(id)}
                  aria-label={`Remove ${fullName(human)}`}
                  className="rounded-full px-1 text-muted hover:text-danger"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
