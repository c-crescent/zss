import type { GameState } from './state';

/**
 * A short history of notable events (a horde alerted, a survivor hurt or
 * killed), so the player can see what happened, especially after a turn
 * resolves. Only the most recent entries are kept.
 */

export const LOG_LIMIT = 100;

export interface LogEntry {
  /** GameState.turnsElapsed when it happened. */
  turn: number;
  message: string;
  tone: 'info' | 'success' | 'warn' | 'danger';
  /** Where it happened, if at a location. */
  locationId?: string;
}

/** Adds an entry to a draft's log, dropping the oldest past LOG_LIMIT. */
export function addLog(draft: Pick<GameState, 'log'>, entry: LogEntry): void {
  draft.log.push(entry);
  if (draft.log.length > LOG_LIMIT) draft.log.splice(0, draft.log.length - LOG_LIMIT);
}
