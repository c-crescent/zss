/**
 * Save migrations: the steps that upgrade an older save to the current
 * SAVE_VERSION (save.ts), so players keep their runs across versions.
 * Design and rules: docs/save-migrations.md.
 *
 * Every bump of SAVE_VERSION adds MIGRATIONS[previous version] in the same commit.
 *
 * Migrations work on raw JSON (`unknown`), never on GameState: they must not
 * import the current schemas, types or content, which keep changing, while an
 * old migration must keep doing what it did when it was written. Any default
 * or id map a step needs is written into it as a fixed value. Like the rest of
 * the sim, a step is deterministic: no Math.random, no clock.
 *
 * Steps receive freshly parsed JSON that nothing else holds, so they may
 * change it in place; they return the upgraded data.
 */

/**
 * One step, from a save version to the next:
 * - 'format': the saved data changes shape, and `migrate` upgrades it.
 * - 'newRuns': only what a new run starts with changed. The data is passed
 *   through as it is (such a step has no `migrate`, so it can't change it), but
 *   a run loaded through it started under the older rules.
 * `note` says what changed, in a few words (for the developer; never shown to players).
 */
export type Migration =
  | { kind: 'format'; note: string; migrate: (data: unknown) => unknown }
  | { kind: 'newRuns'; note: string };

/** A table of steps: MIGRATIONS, or a test's own. */
export type Migrations = Readonly<Record<number, Migration>>;

/** Saves older than this are not upgraded: they are rejected, and a new run starts. */
export const MIN_SUPPORTED_VERSION = 89;

/** A step for a bump where only new runs change. */
export const newRunsOnly = (note: string): Migration => ({ kind: 'newRuns', note });

/** MIGRATIONS[n] upgrades a save from version n to n + 1. */
export const MIGRATIONS: Migrations = {
  89: newRunsOnly('starting packages rebalanced'),
  90: newRunsOnly('starting packages tuned to Helping Hand'),
  91: newRunsOnly('starting packages built around their theme'),
  92: newRunsOnly('starting packages made more distinct'),
  93: {
    kind: 'format',
    note: 'GameState.upgradedFrom (loadSave fills it in for an upgraded run)',
    migrate: (data) => {
      addField(asRecord(data, 'state'), 'upgradedFrom', null);
      return data;
    },
  },
  94: {
    kind: 'format',
    note: 'the Parking Area is merged into the Storage Area (logistics)',
    migrate: (data) => {
      const base = asRecord(asRecord(data, 'state').base, 'state.base');
      const facilities = Array.isArray(base.facilities) ? (base.facilities as string[]) : [];
      const levels = asRecord(base.levels ?? {}, 'state.base.levels');
      const builtAt = asRecord(base.builtAtTurn ?? {}, 'state.base.builtAtTurn');
      // A built Parking Area's levels become Storage Area levels (spaces and a
      // bit of room, so the run keeps what it had).
      if (facilities.includes('parkingArea')) {
        const parked = Number(levels.parkingArea ?? 1);
        if (!facilities.includes('logistics')) {
          facilities.push('logistics');
          builtAt.logistics = builtAt.parkingArea ?? 0;
        }
        levels.logistics = Math.max(Number(levels.logistics ?? 1), parked);
      }
      base.facilities = facilities.filter((f) => f !== 'parkingArea');
      removeField(levels, 'parkingArea');
      removeField(builtAt, 'parkingArea');
      // Work on a Parking Area in progress is dropped, and what it used goes back to storage.
      const state = asRecord(data, 'state');
      const stock = Array.isArray(state.baseInventory) ? (state.baseInventory as unknown[]) : [];
      const jobs = Array.isArray(base.construction) ? (base.construction as unknown[]) : [];
      base.construction = jobs.filter((job) => {
        const c = asRecord(job, 'construction');
        if (c.facility !== 'parkingArea') return true;
        for (const [item, n] of Object.entries(asRecord(c.spent ?? {}, 'construction.spent'))) {
          const have = stock.map((s) => asRecord(s, 'stack')).find((s) => s.item === item);
          if (have) have.quantity = Number(have.quantity) + Number(n);
          else stock.push({ item, quantity: Number(n) });
        }
        return false;
      });
      state.baseInventory = stock;
      return data;
    },
  },
  95: {
    kind: 'format',
    note: 'story milestones and the day-50 win (GameState.story)',
    migrate: (data) => {
      const state = asRecord(data, 'state');
      // Dawn on day 50. A run already past it has won, and is told so if anyone
      // is left; one that ended on that very turn fell before it counted.
      const winTurn = 196;
      const turn = Number(state.turnsElapsed);
      const alive = Array.isArray(state.humans) && state.humans.length > 0;
      const won = alive ? turn >= winTurn : turn > winTurn;
      addField(state, 'story', {
        pending: won && alive ? 'day50' : null,
        wonAtTurn: won ? winTurn : null,
      });
      return data;
    },
  },
  96: {
    kind: 'format',
    note: 'story events (GameState.story.event and .told)',
    migrate: (data) => {
      const story = asRecord(asRecord(data, 'state').story, 'state.story');
      addField(story, 'event', null);
      addField(story, 'told', []);
      return data;
    },
  },
  97: {
    kind: 'format',
    note: 'the answer to the winning story (GameState.story.ending)',
    migrate: (data) => {
      const story = asRecord(asRecord(data, 'state').story, 'state.story');
      // A run that was won and has played on since stayed; one still reading the story gets to choose.
      const playedOn = story.wonAtTurn !== null && story.pending !== 'day50';
      addField(story, 'ending', playedOn ? 'stay' : null);
      return data;
    },
  },
};

/**
 * Runs the steps that take raw save data from version `from` to `to`.
 * `olderStart` is true if any step was 'newRuns'. Throws if a step is
 * missing, or names the version of a step that fails (the original error is
 * its `cause`). The result is not validated: loadSave (save.ts) does that.
 */
export function runMigrations(
  data: unknown,
  from: number,
  to: number,
  steps: Migrations = MIGRATIONS,
): { data: unknown; olderStart: boolean } {
  let olderStart = false;
  for (let v = from; v < to; v++) {
    const step = steps[v];
    // The tests check every version has a step; this is the backstop.
    if (!step) throw new Error(`No migration from save version ${v}.`);
    if (step.kind === 'newRuns') {
      olderStart = true;
      continue;
    }
    try {
      data = step.migrate(data);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not upgrade save from version ${v}: ${reason}`, { cause: error });
    }
  }
  return { data, olderStart };
}

/**
 * The newest save version that needs a committed sample save: the newest one
 * reached by a 'format' step, or MIN_SUPPORTED_VERSION. A 'newRuns' step leaves
 * the data as it was, so the sample before it still stands for it.
 * (`current` is SAVE_VERSION, passed in because save.ts imports this file.)
 */
export function sampleVersionNeeded(current: number, steps: Migrations = MIGRATIONS): number {
  let v = current;
  while (v > MIN_SUPPORTED_VERSION && steps[v - 1]?.kind !== 'format') v--;
  return v;
}

// Helpers for format steps. They read and change raw JSON objects in place.

/** The value as a plain object, or an error naming `what` (e.g. "state.base"). */
export function asRecord(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} is not an object`);
  }
  return value as Record<string, unknown>;
}

/** Sets `key` to `value` unless the object already has it. */
export function addField(obj: Record<string, unknown>, key: string, value: unknown): void {
  if (!(key in obj)) obj[key] = value;
}

/** Moves the value at `from` to `to` (if `from` is there). */
export function renameField(obj: Record<string, unknown>, from: string, to: string): void {
  if (!(from in obj)) return;
  obj[to] = obj[from];
  Reflect.deleteProperty(obj, from);
}

/** Deletes `key`. The schema would drop it anyway; deleting it makes the step say what changed. */
export function removeField(obj: Record<string, unknown>, key: string): void {
  Reflect.deleteProperty(obj, key);
}
