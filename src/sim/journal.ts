import type { GameState } from './state';

/**
 * The run journal: what the player did, in order, so a run can be reviewed
 * (see report.ts). The store adds an entry after each player action (src/store/journal.ts);
 * the sim only keeps the list. Each entry is a plain sentence, such as
 * "Ann builds the Garden", so it reads without any ids. Only the last
 * JOURNAL_LIMIT entries are kept.
 */

export const JOURNAL_LIMIT = 3000;

export interface JournalEntry {
  /** GameState.turnsElapsed when the player did it. */
  turn: number;
  /** The store action, e.g. "build", "endTurn". */
  action: string;
  /** What was done, in words. */
  note: string;
  /** Why the game refused it, if it did (the action then changed nothing). */
  refused?: string;
}

/** The state with `entry` added to its journal (the oldest drop past JOURNAL_LIMIT). */
export function recordJournal(state: GameState, entry: JournalEntry): GameState {
  const journal = [...state.journal, entry];
  return {
    ...state,
    journal: journal.length > JOURNAL_LIMIT ? journal.slice(-JOURNAL_LIMIT) : journal,
  };
}
