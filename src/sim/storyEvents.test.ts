import {
  STORY_EVENT_IDS,
  STORY_EVENT_RULES,
  storyEventDef,
  type ItemId,
  type StoryEventId,
} from '@/content';
import {
  acceptRadioRecruit,
  answerStoryEvent,
  cameByRadio,
  canAnswerStoryEvent,
  closeStoryEvent,
  countItem,
  eventsBetween,
  getClock,
  maxStress,
  resolveTurn,
  storageCapacity,
  storyChance,
  storyDoer,
  storySoFar,
  TURNS_PER_DAY,
  type GameState,
} from '.';
import { addItem } from './humans';
import { deserialize, serialize } from './save';
import { storageWeight } from './storage';
import { sharedGame } from './testing';

const dawnOf = (day: number) => (day - 1) * TURNS_PER_DAY;

/** A group that can't die of anything: to look at the events alone. */
function sturdy(game: GameState): GameState {
  return {
    ...game,
    base: { ...game.base, staticDefence: 1_000_000 },
    humans: game.humans.map((h) => ({
      ...h,
      infection: null,
      stats: { ...h.stats, health: 50, hunger: 60, thirst: 60, stamina: 8, stress: 0, trauma: 0 },
    })),
  };
}

/** Plays dawn after dawn (skipping the turns between), answering with each event's first free choice. */
function eventsOf(seed: string, lastDay = 50) {
  const seen: { id: StoryEventId; day: number }[] = [];
  let game = sharedGame(seed);
  for (let day = 2; day <= lastDay; day++) {
    game = resolveTurn(sturdy({ ...game, turnsElapsed: dawnOf(day) - 1 }));
    const { event } = game.story;
    if (event) {
      seen.push({ id: event.id, day });
      const free = Object.entries(storyEventDef(event.id).choices).find(
        ([, c]) => !c.cost && !c.check,
      );
      game = closeStoryEvent(answerStoryEvent(game, free?.[0] ?? ''));
    }
    game = { ...game, story: { ...game.story, pending: null } };
  }
  return seen;
}

const SEEDS = ['SE-1', 'SE-2', 'SE-3', 'SE-4', 'SE-5', 'SE-6'];
const PLAYED = new Map(SEEDS.map((s) => [s, eventsOf(s)] as const));

/** A game with event `id` waiting, and plenty of everything it may cost. */
function waiting(id: StoryEventId, seed = 'STORY-EVENT'): GameState {
  const game = sharedGame(seed);
  let { baseInventory } = game;
  for (const choice of Object.values(storyEventDef(id).choices)) {
    for (const [item, n] of Object.entries(choice.cost ?? {})) {
      baseInventory = addItem(baseInventory, item as ItemId, n, 0);
    }
  }
  return {
    ...game,
    baseInventory,
    base: { ...game.base, levels: { ...game.base.levels, staticDefence: 1 }, staticDefence: 50 },
    turnsElapsed: dawnOf(5),
    story: { ...game.story, event: { id, turn: dawnOf(5), changes: null } },
  };
}

describe('when story events come', () => {
  it('at most one in each stretch of days, on a day each event allows, none twice', () => {
    for (const [seed, seen] of PLAYED) {
      expect(new Set(seen.map((e) => e.id)).size, seed).toBe(seen.length);
      for (const { id, day } of seen) {
        const { days } = storyEventDef(id);
        expect(day >= days.from && day <= days.to, `${seed}: ${id} on day ${day}`).toBe(true);
      }
      for (const { from, to } of STORY_EVENT_RULES.slots) {
        const here = seen.filter((e) => e.day >= from && e.day <= to);
        expect(here.length, `${seed}: days ${from}-${to}`).toBeLessThanOrEqual(1);
      }
      expect(seen.length, seed).toBeGreaterThanOrEqual(7);
    }
  });

  it('never on a dawn the base is attacked', () => {
    for (const [seed, seen] of PLAYED) {
      for (const { day } of seen) {
        const now = dawnOf(day);
        const attacks = eventsBetween(seed, now, now).filter(
          (e) => e.turn === now && (e.kind === 'horde' || e.kind === 'raid'),
        );
        expect(attacks, `${seed}: day ${day}`).toEqual([]);
      }
    }
  });

  it('are the same for a seed, and differ between seeds', () => {
    expect(eventsOf('SE-1')).toEqual(PLAYED.get('SE-1'));
    const stories = [...PLAYED.values()].map((seen) => seen.map((e) => e.id).join());
    expect(new Set(stories).size).toBeGreaterThan(3);
  });

  it('wait for a dawn when something is unanswered, unread or nobody is home', () => {
    const last = STORY_EVENT_RULES.slots[0].to;
    const before = sturdy({ ...sharedGame('SE-1'), turnsElapsed: dawnOf(last) - 1 });
    const came = resolveTurn(before);
    // By a stretch's last day it's due whatever day was picked (unless attacked; not for this seed).
    expect(came.story.event).not.toBeNull();
    const unread = { ...before, story: { ...before.story, pending: 'day10' as const } };
    expect(resolveTurn(unread).story.event).toBeNull();
    const held = resolveTurn({ ...came, turnsElapsed: dawnOf(14) - 1 });
    expect(held.story.event).toEqual(came.story.event);
  });

  it('leave the turns stream alone', () => {
    const before = sturdy({ ...sharedGame('SE-1'), turnsElapsed: dawnOf(8) - 1 });
    const without = resolveTurn({ ...before, story: { ...before.story, pending: 'day10' } });
    expect(resolveTurn(before).rng).toBe(without.rng);
  });
});

describe('follow-ups', () => {
  /** Dawn on `day`, after `id` was answered on day `on`. */
  const after = (
    day: number,
    id: StoryEventId,
    on: number,
    choice: string,
    worked = true,
    seed = 'SE-1',
  ) => {
    const game = sturdy({ ...sharedGame(seed), turnsElapsed: dawnOf(day) - 1 });
    const told = [{ id, turn: dawnOf(on), choice, worked, by: null }];
    return resolveTurn({ ...game, story: { ...game.story, told } });
  };
  /** Days 28, 34, 38, 44 and 48 end a stretch, so something is due by then; the first without an attack. */
  const comes = (id: StoryEventId, on: number, choice: string, worked = true) => {
    for (const seed of SEEDS) {
      for (const day of [28, 34, 38]) {
        const { event } = after(day, id, on, choice, worked, seed).story;
        if (event) return event.id;
      }
    }
    return null;
  };

  it.each([
    ['shortWave', 'answer', 'directions'],
    ['shortWave', 'listen', 'directions'],
    ['directions', 'write', 'favour'],
    ['pencil', 'truth', 'oneMore'],
    ['pencil', 'bigger', 'box'],
    ['sickChild', 'give', 'boyWalks'],
  ] as const)('%s, %s: leads to %s, before anything new', (first, choice, next) => {
    expect(comes(first, 22, choice)).toBe(next);
  });

  it('never come without the answer, or after a gamble that failed', () => {
    const followUps = STORY_EVENT_IDS.filter((id) => storyEventDef(id).after);
    expect(followUps).not.toContain(comes('shortWave', 22, 'off'));
    expect(followUps).not.toContain(comes('pencil', 22, 'bigger', false));
    for (const [seed, seen] of PLAYED) {
      for (const { id } of seen) {
        const needs = storyEventDef(id).after;
        if (!needs) continue;
        const at = seen.findIndex((e) => e.id === id);
        expect(
          seen.findIndex((e) => e.id === needs.event),
          seed,
        ).toBeLessThan(at);
      }
    }
  });

  it('give it some days first', () => {
    expect(after(28, 'pencil', 26, 'truth').story.event?.id ?? null).not.toBe('oneMore');
  });

  it('can bring someone to the gate, who joins like one from the radio', () => {
    const game = { ...waiting('oneMore'), radioRecruit: null };
    const asked = answerStoryEvent(game, 'wait');
    const visitor = asked.radioRecruit;
    if (!visitor) throw new Error('nobody came');
    expect(cameByRadio(visitor)).toBe(false);
    expect(asked.humans).toHaveLength(game.humans.length);
    expect(asked.story.event?.changes?.[0]).toMatch(/at the gate, asking to join$/);
    const roomy = { ...asked, base: { ...asked.base, survivorSlots: 10 } };
    const joined = acceptRadioRecruit(roomy);
    expect(joined.humans.map((h) => h.id)).toContain(visitor.id);
    expect(deserialize(serialize(joined)).humans).toHaveLength(game.humans.length + 1);
    // Nobody is replaced: the event waits while someone else is at the gate.
    const taken = { ...asked, story: { ...asked.story, event: null, told: [] } };
    const due = {
      ...sturdy({ ...taken, turnsElapsed: dawnOf(28) - 1 }),
      story: {
        ...taken.story,
        told: [
          { id: 'pencil' as const, turn: dawnOf(22), choice: 'truth', worked: true, by: null },
        ],
      },
    };
    expect(resolveTurn(due).story.event?.id).not.toBe('oneMore');
  });
});

describe('answering', () => {
  it('applies every choice cleanly: hurts nobody, survives a save, and goes the same way twice', () => {
    for (const id of STORY_EVENT_IDS) {
      const game = waiting(id);
      for (const choice of Object.keys(storyEventDef(id).choices)) {
        const at = `${id}, ${choice}`;
        expect(canAnswerStoryEvent(game, choice), at).toBeNull();
        const after = answerStoryEvent(game, choice);
        expect(after.story.event?.changes, at).not.toBeNull();
        expect(after.story.told, at).toHaveLength(1);
        expect(after.log.at(-1)?.message, at).not.toContain('{name}');
        const health = (g: GameState) => g.humans.map((h) => h.stats.health);
        expect(health(after), at).toEqual(health(game));
        expect(after.base.staticDefence, at).toBeGreaterThanOrEqual(1);
        expect(after.rng, at).toBe(game.rng);
        expect(deserialize(serialize(after)), at).toEqual(after);
        expect(answerStoryEvent(game, choice), at).toEqual(after);
        expect(game.story.told, at).toHaveLength(0); // the input isn't changed
      }
    }
  });

  it('is done once, and only an answered event can be closed', () => {
    const game = waiting('knock');
    expect(closeStoryEvent(game)).toBe(game);
    const after = answerStoryEvent(game, 'quiet');
    expect(answerStoryEvent(after, 'water')).toBe(after);
    const closed = closeStoryEvent(after);
    expect(closed.story.event).toBeNull();
    expect(closed.story.told).toHaveLength(1);
  });

  it('takes what it costs, and is refused without it', () => {
    const game = waiting('knock');
    const had = countItem(game.baseInventory, 'waterBottle');
    const after = answerStoryEvent(game, 'water');
    expect(countItem(after.baseInventory, 'waterBottle')).toBe(had - 2);
    expect(after.story.event?.changes).toContain('Water Bottle −2');
    const poor = { ...game, baseInventory: [] };
    expect(canAnswerStoryEvent(poor, 'water')).toMatch(/Needs 2 Water Bottle/);
    expect(answerStoryEvent(poor, 'water')).toBe(poor);
    expect(canAnswerStoryEvent(poor, 'nonsense')).not.toBeNull();
  });

  it('never takes stress to the maximum, or lowers one already there', () => {
    const game = waiting('knock');
    const [a, b] = game.humans;
    if (!a || !b) throw new Error('needs two');
    const brink: GameState = {
      ...game,
      humans: [
        { ...a, stats: { ...a.stats, stress: maxStress(a) - 1 } },
        { ...b, stats: { ...b.stats, stress: maxStress(b) } },
      ],
    };
    const after = answerStoryEvent(brink, 'quiet');
    expect(after.humans.map((h) => h.stats.stress)).toEqual([maxStress(a) - 1, maxStress(b)]);
    expect(after.story.event?.changes).toEqual([]);
  });

  it('never breaks the wall', () => {
    const game = waiting('badBeam');
    const weak = { ...game, base: { ...game.base, staticDefence: 3 } };
    expect(answerStoryEvent(weak, 'leave').base.staticDefence).toBe(1);
    const down = { ...game, base: { ...game.base, staticDefence: 0 } };
    expect(answerStoryEvent(down, 'leave').base.staticDefence).toBe(0);
  });

  it('only stores what fits', () => {
    const game = waiting('pencil');
    let full = game.baseInventory;
    while (storageWeight(full) < storageCapacity(game)) full = addItem(full, 'wood', 1, 0);
    const after = answerStoryEvent({ ...game, baseInventory: full }, 'truth');
    expect(after.baseInventory).toEqual(full);
    expect(after.story.event?.changes).toEqual([]);
  });

  it('scouts a location when that is what it found', () => {
    // The gamble goes one way per seed, so look for a seed where it works.
    const found = SEEDS.map((s) => answerStoryEvent(waiting('smoke', s), 'watch')).find(
      (g) => g.story.told[0]?.worked,
    );
    if (!found) throw new Error('it never worked');
    const before = sharedGame(found.seed).locations.filter((l) => l.scouted).length;
    expect(found.locations.filter((l) => l.scouted)).toHaveLength(before + 1);
    expect(found.story.event?.changes?.[0]).toMatch(/ scouted$/);
  });

  it('has odds from the best at the base, up to the highest chance', () => {
    const game = waiting('knock');
    const { ask, quiet } = storyEventDef('knock').choices;
    if (!ask || !quiet) throw new Error('missing choices');
    expect(storyChance(game, quiet)).toBeNull();
    const [a] = game.humans;
    if (!a) throw new Error('needs one');
    const gifted = {
      ...game,
      humans: [{ ...a, trainedSkills: { ...a.trainedSkills, charm: 500, awareness: 500 } }],
    };
    expect(storyChance(gifted, ask)?.result).toBe(STORY_EVENT_RULES.maxChance);
  });

  it('goes by two skills together: the all-rounder does it, not the best at one', () => {
    const game = waiting('knock');
    const { ask } = storyEventDef('knock').choices;
    const [a, b] = game.humans;
    if (!ask?.check || !a || !b) throw new Error('needs two, and a gamble');
    const plain = { ...a.attributes, mental: 10, speed: 10 };
    const none = { ...a.trainedSkills, charm: 0, awareness: 0 };
    const pair: GameState = {
      ...game,
      humans: [
        { ...a, traits: [], attributes: plain, trainedSkills: { ...none, charm: 20 } },
        {
          ...b,
          traits: [],
          attributes: plain,
          trainedSkills: { ...none, charm: 15, awareness: 15 },
        },
      ],
    };
    expect(storyDoer(pair, ask)?.id).toBe(b.id);
    expect(storyChance(pair, ask)).toMatchObject({
      working: `${ask.check.base} + (25 + 25) ÷ 2`,
      result: ask.check.base + 25,
    });
  });
});

describe('the story so far', () => {
  it('has the milestones and the answered events in order', () => {
    const game = sharedGame('SE-1');
    const told = [
      { id: 'knock' as const, turn: dawnOf(6), choice: 'quiet', worked: true, by: null },
      { id: 'dog' as const, turn: dawnOf(13), choice: 'leave', worked: true, by: null },
    ];
    const pages = storySoFar({
      ...game,
      turnsElapsed: dawnOf(15),
      story: { ...game.story, told },
    });
    expect(pages.map((p) => (p.kind === 'event' ? p.told.id : p.story))).toEqual([
      'intro',
      'knock',
      'day10',
      'dog',
    ]);
    expect(getClock(dawnOf(13)).slot).toBe('morning');
  });
});
