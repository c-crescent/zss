import { getClock } from './time';
import { SAVE_VERSION } from './save';
import type { GameState } from './state';

/**
 * A run report the player can export and send for review: the seed, the
 * save format version, when it was exported, the log and the player's
 * journal read as lines, and the whole game state (the same data as a save, so the run can be loaded and
 * inspected). `exportedAt` and `gameVersion` are passed in because the sim never reads the
 * clock or package.json.
 *
 * The journal (journal.ts) lists what the player did. Both it and the log
 * are capped (JOURNAL_LIMIT, LOG_LIMIT), so a very long run loses its start.
 */

export interface RunReport {
  format: 'zss-report';
  /** Bumped if this report's shape changes (2: upgradedFrom). */
  reportVersion: 2;
  exportedAt: string;
  /** The game's version (package.json), e.g. "0.2.0". */
  gameVersion: string;
  seed: string;
  saveVersion: number;
  /** The save version the run was carried over from (docs/save-migrations.md), or null. */
  upgradedFrom: number | null;
  turnsElapsed: number;
  /** "Day 3, afternoon", for a quick look. */
  clock: string;
  /** Oldest first: "Day 2 · evening [warn] Ann was hurt." */
  log: string[];
  /** What the player did, oldest first: "Day 2 · evening  Ann builds the Garden". */
  journal: string[];
  state: GameState;
}

/** Builds the report for `state`; `exportedAt` is an ISO date string. */
export function buildRunReport(
  state: GameState,
  exportedAt: string,
  gameVersion: string,
): RunReport {
  const stamp = (turn: number) => {
    const c = getClock(turn);
    return `Day ${c.day} · ${c.slot}`;
  };
  const now = getClock(state.turnsElapsed);
  return {
    format: 'zss-report',
    reportVersion: 2,
    exportedAt,
    gameVersion,
    seed: state.seed,
    saveVersion: SAVE_VERSION,
    upgradedFrom: state.upgradedFrom,
    turnsElapsed: state.turnsElapsed,
    clock: `Day ${now.day}, ${now.slot}`,
    log: state.log.map((e) => `${stamp(e.turn)} [${e.tone}] ${e.message}`),
    journal: state.journal.map(
      (e) => `${stamp(e.turn)}  ${e.note}${e.refused ? ` (refused: ${e.refused})` : ''}`,
    ),
    state,
  };
}

/** The report as pretty-printed JSON. */
export function runReportJson(state: GameState, exportedAt: string, gameVersion: string): string {
  return JSON.stringify(buildRunReport(state, exportedAt, gameVersion), null, 2);
}

/** A file name such as "zss-K7M2-QX9D-day3.json" (the seed made safe for file names). */
export function runReportFileName(state: Pick<GameState, 'seed' | 'turnsElapsed'>): string {
  const seed = state.seed.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'run';
  return `zss-${seed.slice(0, 40)}-day${getClock(state.turnsElapsed).day}.json`;
}
