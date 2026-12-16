import {
  ENDING_THREADS,
  ENDINGS,
  MILESTONES,
  WIN_DAY,
  type EndingId,
  type MilestoneStoryId,
  type StoryId,
} from '@/content';
import { produce } from 'immer';
import { isGameOver } from './gameOver';
import { addLog } from './log';
import type { GameState } from './state';
import type { ToldStoryEvent, WaitingStoryEvent } from './storyEvents';
import { TURNS_PER_DAY } from './time';

/**
 * The story milestones (MILESTONES, src/content/narrative.ts) and winning.
 * At dawn on a milestone's day its story waits in `GameState.story.pending`
 * until the player has read it. The run is won at dawn on WIN_DAY, and the
 * player answers that story (ENDINGS): take the seats, which ends the run, or
 * stay, and it plays on under the same rules.
 */
export const VICTORY = 'victory';

export interface StoryState {
  /** What waits for the player: a story to read, then (after the winning one) the victory screen; or null. */
  pending: MilestoneStoryId | typeof VICTORY | null;
  /** GameState.turnsElapsed when the run was won, or null. Kept when the group dies later. */
  wonAtTurn: number | null;
  /** How the winning story was answered (ENDINGS), or null until then. `seats` ends the run (see gameOver.ts). */
  ending: EndingId | null;
  /** The story event in front of the player (see storyEvents.ts), or null. */
  event: WaitingStoryEvent | null;
  /** Every story event answered so far, oldest first. */
  told: ToldStoryEvent[];
}

export const newStory = (): StoryState => ({
  pending: null,
  wonAtTurn: null,
  ending: null,
  event: null,
  told: [],
});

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
 * winning story isn't closed but answered: see answerRoad.
 */
export function readStory(state: GameState): GameState {
  if (state.story.pending === null || state.story.pending === WIN_STORY) return state;
  return produce(state, (draft) => {
    draft.story.pending = null;
  });
}

/**
 * Answers the winning story (instant). Both answers lead on to the victory
 * screen, which is saved like a story so a reload can't lose it. `stay` plays
 * on; `seats` ends the run, won. Unchanged unless that story is waiting.
 */
export function answerRoad(state: GameState, ending: EndingId): GameState {
  if (state.story.pending !== WIN_STORY || isGameOver(state)) return state;
  return produce(state, (draft) => {
    draft.story.pending = VICTORY;
    draft.story.ending = ending;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message:
        ending === 'seats'
          ? `Everyone left ${draft.base.name} on the trucks, and headed north.`
          : `The trucks went north. ${draft.base.name} stays open.`,
    });
  });
}

/** Whether `story` is the one that is answered (answerRoad) rather than just read. */
export const isWinStory = (story: StoryId): boolean => story === WIN_STORY;

/** What the victory screen tells: the ending's text, then a line for each thread of story events the run followed. */
export function endingText(state: Pick<GameState, 'story'>): string[] {
  const { ending, told } = state.story;
  if (!ending) return [];
  const lines = Object.values(ENDING_THREADS).flatMap((thread) => {
    const line = thread.find((l) =>
      told.some((t) => t.id === l.event && l.answers.includes(t.choice) && t.worked === !l.failed),
    );
    return line ? [line[ending]] : [];
  });
  return [ENDINGS[ending].text, ...lines];
}

/**
 * The stories told so far, oldest first, for reading again. Worked out from how
 * far the run got, so a run from before a milestone existed has it too. The
 * opening comes first; a group that fell at a milestone's dawn never saw it.
 */
export function storiesTold(state: Pick<GameState, 'turnsElapsed' | 'humans'>): StoryId[] {
  const seenUntil = state.turnsElapsed - (state.humans.length === 0 ? 1 : 0);
  return ['intro', ...MILESTONES.filter((m) => dawnOf(m.day) <= seenUntil).map((m) => m.story)];
}

/** One page of the story so far: a milestone's story (or the opening), or an answered event. */
export type StoryPage = { kind: 'story'; story: StoryId } | { kind: 'event'; told: ToldStoryEvent };

/** Everything told so far, in order: the opening, then milestones and events as they came. */
export function storySoFar(
  state: Pick<GameState, 'turnsElapsed' | 'humans' | 'story'>,
): StoryPage[] {
  const turnOf = (story: StoryId) => {
    const milestone = MILESTONES.find((m) => m.story === story);
    return milestone ? dawnOf(milestone.day) : -1;
  };
  return [
    ...storiesTold(state).map((story) => ({
      turn: turnOf(story),
      page: { kind: 'story', story } as StoryPage,
    })),
    ...state.story.told.map((told) => ({
      turn: told.turn,
      page: { kind: 'event', told } as StoryPage,
    })),
  ]
    .sort((a, b) => a.turn - b.turn)
    .map(({ page }) => page);
}

/** Whether the run has been won, whatever happened to the group since. */
export const hasWon = (state: Pick<GameState, 'story'>): boolean => state.story.wonAtTurn !== null;
