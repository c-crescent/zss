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

export interface Migration {
  /**
   * 'format': the saved data changes shape.
   * 'newRuns': only what a new run starts with changed; the data is untouched,
   * but a run loaded through this step started under the older rules.
   */
  kind: 'format' | 'newRuns';
  /** What the step does, in a few words (for the developer; never shown to players). */
  note: string;
  migrate: (data: unknown) => unknown;
}

/** Saves older than this are not upgraded: they are rejected, and a new run starts. */
export const MIN_SUPPORTED_VERSION = 89;

/** A step for a bump where only new runs change: the data is passed through as it is. */
export const newRunsOnly = (note: string): Migration => ({
  kind: 'newRuns',
  note,
  migrate: (data) => data,
});

/** MIGRATIONS[n] upgrades a save from version n to n + 1. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  89: newRunsOnly('starting packages rebalanced'),
  90: newRunsOnly('starting packages tuned to Helping Hand'),
  91: newRunsOnly('starting packages built around their theme'),
  92: newRunsOnly('starting packages made more distinct'),
};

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
