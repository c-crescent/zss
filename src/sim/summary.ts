import type { FacilityId } from '@/content';
import { facilityLevel } from './base';
import type { FallenSurvivor } from './deaths';
import { hasLeft } from './gameOver';
import type { GameState } from './state';
import { hasWon } from './story';
import { getClock, type Clock } from './time';

/**
 * The end-of-run summary: facts worked out from the finished state (nothing
 * extra is stored, so it also works for saves from before it existed). Shown
 * by the game-over and victory panels.
 */

export interface RunSummary {
  seed: string;
  baseName: string;
  /** Where the run ended: the day and time slot reached. */
  clock: Clock;
  turns: number;
  /** The run was won (it may have gone on since). */
  won: boolean;
  /** The survivors took the seats on the trucks, which ended the run. */
  left: boolean;
  /** Survivors still alive: 0 if everyone died. */
  alive: number;
  /** Everyone who died this run, in order (at game over that is every survivor). */
  survivorsLost: number;
  firstToFall: FallenSurvivor | null;
  lastToFall: FallenSurvivor | null;
  /** The survivor who lasted longest in the group (ties: the first to fall), or null if nobody died. */
  longestLived: FallenSurvivor | null;
  /** Each survivor's ultimate fate (starved, put down, exiled…), most common first (ties: the one seen first). */
  causes: { cause: string; count: number }[];
  /** The place with the most deaths (ties: the first to have one), or null if nobody died. */
  deadliestPlace: { place: string; count: number } | null;
  /** Finished facilities with their levels, in the order they were built. */
  facilities: { id: FacilityId; level: number }[];
}

/** Counts each distinct value, most common first, keeping first-seen order among ties. */
function tally(values: readonly string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
}

/** What happened this run, from `state`. Works mid-run too (it just counts so far). */
export function summarizeRun(state: GameState): RunSummary {
  const places = tally(state.fallen.map((f) => f.place))[0];
  return {
    seed: state.seed,
    baseName: state.base.name,
    clock: getClock(state.turnsElapsed),
    turns: state.turnsElapsed,
    won: hasWon(state),
    left: hasLeft(state),
    alive: state.humans.length,
    survivorsLost: state.fallen.length,
    firstToFall: state.fallen[0] ?? null,
    lastToFall: state.fallen.at(-1) ?? null,
    longestLived:
      state.fallen.reduce<FallenSurvivor | null>(
        (best, f) => (!best || f.survivedTurns > best.survivedTurns ? f : best),
        null,
      ) ?? null,
    causes: tally(state.fallen.map((f) => f.cause)).map(({ value, count }) => ({
      cause: value,
      count,
    })),
    deadliestPlace: places ? { place: places.value, count: places.count } : null,
    facilities: state.base.facilities.map((id) => ({ id, level: facilityLevel(state, id) })),
  };
}
