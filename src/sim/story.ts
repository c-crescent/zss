import { MILESTONES, WIN_DAY, type MilestoneStoryId, type StoryId } from '@/content';
import { produce } from 'immer';
import { isGameOver } from './gameOver';
import { addLog } from './log';
import type { GameState } from './state';
import { TURNS_PER_DAY } from './time';

/**
 * The story milestones (MILESTONES, src/content/narrative.ts) and winning.
 * At dawn on a milestone's day its story waits in `GameState.story.pending`
 * until the player has read it. The run is won at dawn on WIN_DAY; a won run
 * plays on under the same rules, so nothing else in the sim depends on it.
 */
export const VICTORY = 'victory';

export interface StoryState {
  /** What waits for the player: a story to read, then (after the winning one) the victory screen; or null. */
  pending: MilestoneStoryId | typeof VICTORY | null;
  /** GameState.turnsElapsed when the run was won, or null. Kept when the group dies later. */
  wonAtTurn: number | null;
}

export const newStory = (): StoryState => ({ pending: null, wonAtTurn: null });

/** The story that tells of the win. */
const WIN_STORY = MILESTONES.find((m) => m.day === WIN_DAY)?.story ?? null;

/** The turn a day's dawn falls on. */
const dawnOf = (day: number) => (day - 1) * TURNS_PER_DAY;

/**
 * Turn phase, last of all: the milestone that falls on this turn, if any.
 * It comes after the base events, so a group that falls at that very dawn
 * doesn't see it (or win).
 */
export function advanceStory(draft: GameState): void {
  if (isGameOver(draft)) return;
  const now = draft.turnsElapsed;
  const milestone = MILESTONES.find((m) => dawnOf(m.day) === now);
  if (!milestone) return;
  draft.story.pending = milestone.story;
  if (milestone.day === WIN_DAY) {
    draft.story.wonAtTurn = now;
    addLog(draft, {
      turn: now,
      tone: 'success',
      message: `The road north is open: ${draft.base.name} held out until day ${WIN_DAY}.`,
    });
  }
}

/**
 * The waiting story has been read, or the victory screen closed (instant). The
 * winning story leads on to the victory screen, which is saved like a story so
 * a reload can't lose it.
 */
export function readStory(state: GameState): GameState {
  if (state.story.pending === null) return state;
  return produce(state, (draft) => {
    draft.story.pending = state.story.pending === WIN_STORY ? VICTORY : null;
  });
}

/**
 * The stories told so far, oldest first, for reading again. Worked out from how
 * far the run got, so a run from before a milestone existed has it too. The
 * opening comes first; a group that fell at a milestone's dawn never saw it.
 */
export function storiesTold(state: Pick<GameState, 'turnsElapsed' | 'humans'>): StoryId[] {
  const seenUntil = state.turnsElapsed - (isGameOver(state) ? 1 : 0);
  return ['intro', ...MILESTONES.filter((m) => dawnOf(m.day) <= seenUntil).map((m) => m.story)];
}

/** Whether the run has been won, whatever happened to the group since. */
export const hasWon = (state: Pick<GameState, 'story'>): boolean => state.story.wonAtTurn !== null;
