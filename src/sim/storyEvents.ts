import {
  itemDef,
  RELATIONSHIP_RULES,
  SKILLS,
  STORY_EVENT_IDS,
  STORY_EVENT_RULES,
  storyEventDef,
  type ItemId,
  type SkillId,
  type StoryChoiceDef,
  type StoryEffects,
  type StoryEventDef,
  type StoryEventId,
} from '@/content';
import { produce } from 'immer';
import { bringToGate, staticDefenceMax } from './base';
import { gameOverBlock, isGameOver } from './gameOver';
import {
  addItem,
  countItem,
  fullName,
  maxStress,
  removeItem,
  skillValue,
  type Human,
  type Worked,
} from './humans';
import { revealLocation } from './locations/special';
import { addLog } from './log';
import { createRng } from './rng';
import { deriveSeed, STREAMS } from './seed';
import type { GameState } from './state';
import { fitsInStorage } from './storage';
import { getClock, TURNS_PER_DAY } from './time';
import { humansAtBase } from './transfer';

/**
 * Story events (docs/story-events.md; text and numbers in
 * src/content/storyEvents.ts): scenes between the milestones with a choice.
 * One waits in `GameState.story.event` until the player has answered it
 * (`answerStoryEvent`) and read how it went (`closeStoryEvent`); what was
 * answered is kept in `GameState.story.told`.
 *
 * Their own stream, never the turns stream: `storyEvents/slot<n>/day` (when),
 * `storyEvents/slot<n>/event` (which) and `storyEvents/<event>/<choice>` (how
 * it goes), so the same seed and the same choices always tell the same story.
 */

/** An event that was answered, for the story so far. */
export interface ToldStoryEvent {
  id: StoryEventId;
  /** GameState.turnsElapsed when it came. */
  turn: number;
  choice: string;
  /** Whether it worked: always true for a choice without a gamble. */
  worked: boolean;
  /** The first name of the survivor who did it, for a choice with a gamble. */
  by: string | null;
}

/** The event the player has in front of them. */
export interface WaitingStoryEvent {
  id: StoryEventId;
  turn: number;
  /** What the answer changed, a line each, once there is one (then it is the last of `told`). */
  changes: string[] | null;
}

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

const entries = (items: Partial<Record<ItemId, number>> | undefined) =>
  Object.entries(items ?? {}) as [ItemId, number][];

/** What a cost and effects change, in words, a line each: "Water Bottle −2", "Stress −1". */
export function storyChanges(
  effects: StoryEffects = {},
  cost: StoryChoiceDef['cost'] = {},
): string[] {
  return [
    ...entries(cost).map(([item, n]) => `${itemDef(item).name} ${signed(-n)}`),
    ...entries(effects.items).map(([item, n]) => `${itemDef(item).name} ${signed(n)}`),
    ...(effects.stress ? [`Stress ${signed(effects.stress)}`] : []),
    ...(effects.bond ? [`Relationships ${signed(effects.bond)}`] : []),
    ...(effects.defence ? [`Static Defence ${signed(effects.defence)}`] : []),
    ...(effects.reveal ? ['A location scouted'] : []),
    ...(effects.recruit ? ['Someone asks to join'] : []),
  ];
}

// ── When one comes, and which ───────────────────────────────

const isUnscouted = (l: GameState['locations'][number]) => !l.scouted;

/** Whether an earlier event was answered as a follow-up needs, long enough ago. A gamble that failed leads nowhere. */
const followsFrom = (
  state: GameState,
  after: NonNullable<StoryEventDef['after']>,
  day: number,
): boolean =>
  state.story.told.some(
    (t) =>
      t.id === after.event &&
      t.worked &&
      after.answers.includes(t.choice) &&
      day - getClock(t.turn).day >= after.days,
  );

/** Whether `id` can come today. */
function canHappen(state: GameState, id: StoryEventId, day: number, atBase: number): boolean {
  const def = storyEventDef(id);
  if (day < def.days.from || day > def.days.to) return false;
  if (state.story.told.some((t) => t.id === id)) return false;
  if (atBase < (def.needs?.atBase ?? 1)) return false;
  if (state.base.staticDefence < (def.needs?.defence ?? 0)) return false;
  if (def.after && !followsFrom(state, def.after, day)) return false;
  // What its choices promise has to be there: a location to scout, a free place at the gate.
  const gives = (effect: 'reveal' | 'recruit') =>
    Object.values(def.choices).some((c) => c.outcome.effects?.[effect]);
  if (gives('recruit') && state.radioRecruit) return false;
  return !gives('reveal') || state.locations.some(isUnscouted);
}

/**
 * Turn phase, just before the milestones: at dawn, the event of this stretch
 * of days (STORY_EVENT_RULES.slots), if it's due and the dawn will do: no
 * attack, somebody home, and nothing else waiting to be read.
 */
export function advanceStoryEvents(draft: GameState): void {
  const turn = draft.turnsElapsed;
  if (turn % TURNS_PER_DAY !== 0 || isGameOver(draft)) return;
  const { day } = getClock(turn);
  const slot = STORY_EVENT_RULES.slots.findIndex((s) => day >= s.from && day <= s.to);
  const range = STORY_EVENT_RULES.slots[slot];
  if (!range || draft.story.pending || draft.story.event) return;
  if (draft.story.told.some((t) => getClock(t.turn).day >= range.from)) return; // had this one
  const stream = `${STREAMS.storyEvents}/slot${slot}`;
  if (day < createRng(deriveSeed(draft.seed, `${stream}/day`)).int(range.from, range.to)) return;
  const atBase = humansAtBase(draft).length;
  if (atBase === 0 || draft.baseAttacks.length > 0) return;
  const open = STORY_EVENT_IDS.filter((id) => canHappen(draft, id, day, atBase));
  // What an earlier answer led to goes before anything new.
  const followUps = open.filter((id) => storyEventDef(id).after);
  const pool = followUps.length > 0 ? followUps : open;
  if (pool.length === 0) return;
  const id = createRng(deriveSeed(draft.seed, `${stream}/event`)).pickWeighted(
    pool,
    (e) => storyEventDef(e).weight,
  );
  draft.story.event = { id, turn, changes: null };
}

// ── Answering ───────────────────────────────────────────────

/** Two skills of one survivor, averaged (rounded down): what a gamble goes by. */
const pairValue = (h: Human, [a, b]: readonly [SkillId, SkillId]) =>
  Math.floor((skillValue(h, a) + skillValue(h, b)) / 2);

/** Who at the base would do a choice with a gamble: the best at its two skills together (the first in the roster on a tie). */
export function storyDoer(state: GameState, choice: StoryChoiceDef): Human | null {
  const { check } = choice;
  if (!check) return null;
  let best: Human | null = null;
  for (const h of humansAtBase(state)) {
    if (!best || pairValue(h, check.skills) > pairValue(best, check.skills)) best = h;
  }
  return best;
}

/** The chance (%) of a choice with a gamble; null for a certain one. */
export function storyChance(state: GameState, choice: StoryChoiceDef): Worked | null {
  const { check } = choice;
  if (!check) return null;
  const doer = storyDoer(state, choice);
  const [a, b] = check.skills;
  const [valueA, valueB] = doer ? [skillValue(doer, a), skillValue(doer, b)] : [0, 0];
  const max = STORY_EVENT_RULES.maxChance;
  return {
    formula: `${check.base} + the average of ${SKILLS[a].name} and ${SKILLS[b].name}, at most ${max}`,
    working: `${check.base} + (${valueA} + ${valueB}) ÷ 2`,
    result: Math.min(max, check.base + (doer ? pairValue(doer, check.skills) : 0)),
    unit: '%',
  };
}

/** Text with `{name}` filled in. */
export const storyText = (text: string, name: string | null): string =>
  text.replaceAll('{name}', name ?? 'someone');

/** The choice `id` of the waiting event, if it has one by that id. */
const choiceOf = (event: WaitingStoryEvent | null, id: string): StoryChoiceDef | undefined =>
  event ? storyEventDef(event.id).choices[id] : undefined;

/** Why the waiting event can't be answered with `choiceId`, or null if it can. */
export function canAnswerStoryEvent(state: GameState, choiceId: string): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const { event } = state.story;
  if (!event || event.changes) return 'Nothing is waiting for an answer.';
  const choice = choiceOf(event, choiceId);
  if (!choice) return 'Unknown choice.';
  for (const [item, n] of entries(choice.cost)) {
    const have = countItem(state.baseInventory, item);
    if (have < n)
      return `Needs ${n} ${itemDef(item).name} in base storage (there ${have === 1 ? 'is' : 'are'} ${have}).`;
  }
  if (choice.check && !storyDoer(state, choice)) return 'Nobody is at the base.';
  return null;
}

/** Applies an outcome's effects to the draft; returns what really changed, in words. */
function applyEffects(draft: GameState, effects: StoryEffects, rng: ReturnType<typeof createRng>) {
  const home = humansAtBase(draft);
  const got: Partial<Record<ItemId, number>> = {};
  for (const [item, n] of entries(effects.items)) {
    let fits = n;
    while (fits > 0 && !fitsInStorage(draft, item, fits)) fits--;
    if (fits === 0) continue;
    draft.baseInventory = addItem(draft.baseInventory, item, fits, draft.turnsElapsed);
    got[item] = fits;
  }

  let stressed = false;
  for (const h of home) {
    const before = h.stats.stress;
    const change = effects.stress ?? 0;
    // It never breaks anyone, and leaves someone already past that point as they are.
    h.stats.stress =
      change > 0
        ? Math.max(before, Math.min(maxStress(h) - 1, before + change))
        : Math.max(0, before + change);
    stressed ||= h.stats.stress !== before;
  }

  if (effects.bond) {
    const { min, max } = RELATIONSHIP_RULES;
    for (const a of home) {
      for (const b of home) {
        if (a.id === b.id) continue;
        const points = (a.info.relationships[b.id] ?? min) + effects.bond;
        a.info.relationships[b.id] = Math.min(max, Math.max(min, points));
      }
    }
  }

  const wall = draft.base.staticDefence;
  if (effects.defence) {
    // A loss leaves at least 1 (and an already broken wall as it is); a gain stops at the maximum.
    draft.base.staticDefence =
      effects.defence < 0
        ? Math.min(wall, Math.max(1, wall + effects.defence))
        : Math.max(wall, Math.min(staticDefenceMax(draft), wall + effects.defence));
  }

  const lines = storyChanges({
    items: got,
    ...(stressed && effects.stress ? { stress: effects.stress } : {}),
    ...(effects.bond && home.length > 1 ? { bond: effects.bond } : {}),
    defence: draft.base.staticDefence - wall,
  });

  const unscouted = draft.locations.filter(isUnscouted);
  if (effects.reveal && unscouted.length > 0) {
    const place = rng.pick(unscouted);
    revealLocation(place, new Set(draft.locations.map((l) => l.name)));
    place.touchedAtTurn = draft.turnsElapsed; // so it doesn't vanish before anyone can go
    lines.push(`${place.name} scouted`);
  }
  if (effects.recruit && !draft.radioRecruit) {
    lines.push(`${fullName(bringToGate(draft, 'story', rng))} is at the gate, asking to join`);
  }
  return lines;
}

/**
 * Answers the waiting event (instant): takes the cost, rolls the gamble if
 * there is one, and applies what happens. The event then waits to be read and
 * closed. Unchanged if refused (see canAnswerStoryEvent).
 */
export function answerStoryEvent(state: GameState, choiceId: string): GameState {
  if (canAnswerStoryEvent(state, choiceId)) return state;
  return produce(state, (draft) => {
    const { event } = draft.story;
    const choice = choiceOf(event, choiceId);
    if (!event || !choice) return;
    const rng = createRng(deriveSeed(draft.seed, `${STREAMS.storyEvents}/${event.id}/${choiceId}`));
    const chance = storyChance(draft, choice);
    const by = storyDoer(draft, choice)?.info.firstName ?? null;
    const worked = chance === null || rng.int(0, 99) < chance.result;
    const outcome = worked ? choice.outcome : (choice.failure ?? choice.outcome);

    for (const [item, n] of entries(choice.cost)) {
      draft.baseInventory = removeItem(draft.baseInventory, item, n);
    }
    event.changes = [
      ...storyChanges({}, choice.cost),
      ...applyEffects(draft, outcome.effects ?? {}, rng),
    ];
    draft.story.told.push({ id: event.id, turn: event.turn, choice: choiceId, worked, by });
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'info',
      message:
        `${storyEventDef(event.id).title}: ${storyText(outcome.text, by)}` +
        (event.changes.length > 0 ? ` (${event.changes.join(', ')})` : ''),
    });
  });
}

/** The answered event has been read (instant). Unchanged while it still needs an answer. */
export function closeStoryEvent(state: GameState): GameState {
  if (!state.story.event?.changes) return state;
  return produce(state, (draft) => {
    draft.story.event = null;
  });
}

/** A told event's label and how it went, with the name filled in (for reading it again). */
export function storyAnswer(told: ToldStoryEvent): { label: string; text: string } {
  const choice = storyEventDef(told.id).choices[told.choice];
  if (!choice) return { label: '', text: '' };
  const outcome = told.worked ? choice.outcome : (choice.failure ?? choice.outcome);
  return { label: storyText(choice.label, told.by), text: storyText(outcome.text, told.by) };
}
