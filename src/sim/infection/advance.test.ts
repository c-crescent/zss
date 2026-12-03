import { CONSTRUCTION_MATERIALS, GRIEF_RULES, INFECTION_RULES } from '@/content';
import { startBuilding, canAssignBuilder } from '../base/building';
import { canStartCooking } from '../base/cooking';
import { canTrain } from '../base/training';
import { fightScore } from '../encounters';
import { eventsBetween } from '../events/schedule';
import { isGameOver } from '../gameOver';
import { addItem, countItem, type Human, type Infection } from '../humans';
import { canAssign } from '../missions';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { EXILED_CAUSE } from './advance';

/** Everyone in a new game is still around after `turns` turns (nobody breaks under stress), with h1 training if asked. */
function allSurvive(seed: string, turns: number, training = false): boolean {
  const game = newGame(seed);
  let g: GameState = training ? { ...game, base: { ...game.base, traineeId: 'h1' } } : game;
  const n = g.humans.length;
  for (let i = 0; i < turns; i++) g = resolveTurn(g);
  return g.humans.length === n;
}

/** The first seed with no base events (caravan, horde, raid) in its first 40 turns, and where nobody dies in the first `survive`, so nothing else interferes. */
function quietSeed(survive: number, training = false): string {
  for (let i = 0; i < 2000; i++) {
    const seed = `QUIET-${i}`;
    if (eventsBetween(seed, 0, 40).length === 0 && allSurvive(seed, survive, training)) return seed;
  }
  throw new Error('no quiet seed');
}
const SEED = quietSeed(16);

const bite = (over: Partial<Infection> = {}): Infection => ({
  bittenAtTurn: 0,
  incubation: 12,
  site: 'leg',
  cutAttempted: false,
  cleanAttempted: false,
  suppressedFor: 0,
  suppressedTotal: 0,
  ...over,
});

/** Relationships towards h1 by id, e.g. `{ h2: 50 }`; everyone else at 0. */
type Bonds = Record<string, number>;

/** A quiet new game at turn 0: h1 bitten (as given), the others feeling `bonds` towards h1. */
function sick(over: Partial<Infection> = {}, bonds: Bonds = {}, seed = SEED): GameState {
  const game = newGame(seed);
  return {
    ...game,
    humans: game.humans.map((h) => {
      if (h.id === 'h1') return { ...h, infection: bite(over) };
      const relationships = { ...h.info.relationships, h1: bonds[h.id] ?? 0 };
      return { ...h, info: { ...h.info, relationships } };
    }),
  };
}
/** The same game without the bite. */
const healthyTwin = (game: GameState): GameState => ({
  ...game,
  humans: game.humans.map((h) => ({ ...h, infection: null })),
});

const play = (game: GameState, turns: number): GameState => {
  let g = game;
  for (let i = 0; i < turns; i++) g = resolveTurn(g);
  return g;
};
const human = (g: GameState, id: string): Human | undefined => g.humans.find((h) => h.id === id);
const messages = (g: GameState) => g.log.map((e) => e.message);

describe('the countdown', () => {
  it('runs without anyone noticing at first, then logs the fever and the critical stage', () => {
    let g = sick();
    const seen: string[] = [];
    for (let t = 0; t < 9; t++) {
      g = resolveTurn(g); // this turn's countdown has run for t turns
      for (const m of messages(g)) if (/fever|critical/.test(m) && !seen.includes(m)) seen.push(m);
      // 12 turns: the fever starts at 4 elapsed, critical at 8.
      if (t === 3) expect(seen).toHaveLength(0);
      if (t === 4) expect(seen).toHaveLength(1);
      if (t === 7) expect(seen).toHaveLength(1);
      if (t === 8) expect(seen).toHaveLength(2);
    }
    expect(seen[0]).toMatch(/has a fever\. About 2 days left\./);
    expect(seen[1]).toMatch(/is critical and can no longer work\. About 1 day left\./);
    expect(human(g, 'h1')).toBeDefined();
  });

  it('shakes Friends and better at the same place when the fever starts, once', () => {
    const bonds = { h2: 50, h3: 70, h4: 30 };
    const g = sick({}, bonds);
    const ctrl = healthyTwin(g);
    const stressBefore = (x: GameState, id: string) => human(x, id)?.stats.stress ?? 0;
    const after = play(g, 5); // past the fever at turn 4
    const control = play(ctrl, 5);
    expect(stressBefore(after, 'h2') - stressBefore(control, 'h2')).toBe(1);
    expect(stressBefore(after, 'h3') - stressBefore(control, 'h3')).toBe(1);
    const sparedOnes = g.humans.filter((h) => !(h.id in bonds) && h.id !== 'h1');
    for (const h of sparedOnes) expect(stressBefore(after, h.id)).toBe(stressBefore(control, h.id));
    expect(stressBefore(after, 'h4')).toBe(stressBefore(control, 'h4')); // an Acquaintance
    // Not again in the next turns.
    const later = play(g, 7);
    expect(stressBefore(later, 'h2') - stressBefore(play(ctrl, 7), 'h2')).toBe(1);
  });

  it('stands still while an antibiotic has it paused, and carries on after', () => {
    const g = sick({ suppressedFor: 3 });
    const mid = play(g, 3);
    expect(human(mid, 'h1')?.infection).toMatchObject({ suppressedFor: 0, suppressedTotal: 3 });
    expect(messages(mid).some((m) => /fever/.test(m))).toBe(false);
    // 12 turns of countdown + 3 paused: the 16th turn (number 15) exiles them.
    expect(human(play(g, 15), 'h1')).toBeDefined();
    expect(human(play(g, 16), 'h1')).toBeUndefined();
  });

  it('takes a survivor off their base job the turn before they turn critical', () => {
    const quiet = sick({}, {}, quietSeed(9, true)); // h1 survives training for the whole test
    const g = { ...quiet, base: { ...quiet.base, traineeId: 'h1' } };
    expect(play(g, 6).base.traineeId).toBe('h1');
    expect(play(g, 7).base.traineeId).toBe('h1');
    expect(play(g, 8).base.traineeId).toBeNull(); // critical from elapsed 8 (relieved on turn 7)
  });
});

describe('turning: exile', () => {
  it('exiles them when the countdown ends, not before', () => {
    const g = sick({ incubation: 8 });
    expect(human(play(g, 8), 'h1')).toBeDefined(); // after turns 0–7: elapsed 7
    const after = play(g, 9); // turn 8: elapsed 8 = incubation
    expect(human(after, 'h1')).toBeUndefined();
    expect(after.fallen.map((f) => f.cause)).toEqual([EXILED_CAUSE]);
    const last = after.log.at(-1);
    expect(last?.message).toMatch(/^.+ was bitten, and has been exiled from .+\.$/);
    expect(last?.tone).toBe('danger');
  });

  it('is never an attack: nobody else is hurt', () => {
    const g = sick({ incubation: 8 }); // everyone else a stranger
    const after = play(g, 9);
    const control = play(
      { ...g, humans: g.humans.map((h) => (h.id === 'h1' ? { ...h, infection: null } : h)) },
      9,
    );
    for (const h of after.humans) {
      expect(h.stats).toEqual(human(control, h.id)?.stats);
      expect(h.infection).toBeNull();
    }
    expect(after.base.staticDefence).toBe(control.base.staticDefence);
  });

  it('leaves their belongings in base storage', () => {
    const g = sick({ incubation: 8 });
    const loaded: GameState = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'serum', 2) } : h,
      ),
    };
    const before = countItem(loaded.baseInventory, 'serum');
    expect(countItem(play(loaded, 9).baseInventory, 'serum')).toBe(before + 2);
  });

  it('grieves by how close they were', () => {
    const grief = GRIEF_RULES.loss;
    const bonds = { h2: 50, h3: 70, h4: 90, h5: 30 };
    const g = sick({ incubation: 8 }, bonds);
    const ctrl = play({ ...healthyTwin(g), humans: healthyTwin(g).humans.map((h) => h) }, 9);
    const after = play(g, 9);
    const delta = (id: string, stat: 'trauma' | 'stress') =>
      (human(after, id)?.stats[stat] ?? 0) - (human(ctrl, id)?.stats[stat] ?? 0);
    if (human(after, 'h2')) {
      expect(delta('h2', 'trauma')).toBe(grief.Friend.trauma);
      expect(delta('h2', 'stress')).toBeGreaterThanOrEqual(grief.Friend.stress);
    }
    if (human(after, 'h3')) expect(delta('h3', 'trauma')).toBe(grief['Close Friend'].trauma);
    if (human(after, 'h4')) expect(delta('h4', 'trauma')).toBe(grief.Partners.trauma);
    if (human(after, 'h5')) expect(delta('h5', 'trauma')).toBe(0);
  });

  it('on a visit: the group grieves in full, those at base by half, and the location keeps their things', () => {
    const game = newGame(SEED);
    const first = game.locations[0];
    if (!first) throw new Error('no location');
    const humans = game.humans.map((h) => {
      const relationships = { ...h.info.relationships, h1: 90 };
      return { ...h, info: { ...h.info, relationships } };
    });
    let g: GameState = {
      ...game,
      humans: humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'bandages', 2) } : h,
      ),
      locations: [
        { ...first, distance: 1, hidden: { ...first.hidden, zombies: 'none', npc: null } },
        ...game.locations.slice(1),
      ],
    };
    g = resolveTurn(g, [{ kind: 'visit', locationId: first.id, humanIds: ['h1', 'h2'] }]);
    g = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, infection: bite({ incubation: 1 }) } : h,
      ),
    };
    const baseTrauma = human(g, 'h3')?.stats.trauma ?? 0;
    const partnerTrauma = human(g, 'h2')?.stats.trauma ?? 0;
    const before = countItem(g.locations[0]?.hidden.items ?? [], 'bandages');
    const after = resolveTurn(g);
    expect(human(after, 'h1')).toBeUndefined();
    expect(human(after, 'h2')?.stats.trauma).toBe(partnerTrauma + GRIEF_RULES.loss.Partners.trauma);
    expect(human(after, 'h3')?.stats.trauma).toBe(
      baseTrauma + Math.floor(GRIEF_RULES.loss.Partners.trauma * GRIEF_RULES.awayShare),
    );
    expect(countItem(after.locations[0]?.hidden.items ?? [], 'bandages')).toBe(before + 2);
    expect(after.missions[0]?.humanIds).toEqual(['h2']);
  });

  it('alone on a visit, they just go and the mission ends', () => {
    const game = newGame(SEED);
    const first = game.locations[0];
    if (!first) throw new Error('no location');
    let g: GameState = {
      ...game,
      locations: [
        { ...first, distance: 1, hidden: { ...first.hidden, zombies: 'none', npc: null } },
        ...game.locations.slice(1),
      ],
    };
    g = resolveTurn(g, [{ kind: 'visit', locationId: first.id, humanIds: ['h1'] }]);
    g = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, infection: bite({ incubation: 1 }) } : h,
      ),
    };
    const after = resolveTurn(g);
    expect(human(after, 'h1')).toBeUndefined();
    expect(after.missions).toEqual([]);
    expect(after.fallen).toHaveLength(1);
  });

  it('ends the run if the last survivor turns', () => {
    const g = sick({ incubation: 4 });
    const alone: GameState = { ...g, humans: g.humans.filter((h) => h.id === 'h1') };
    const after = play(alone, 5);
    expect(after.humans).toEqual([]);
    expect(isGameOver(after)).toBe(true);
  });
});

describe('sickness and fighting', () => {
  const g = sick();
  const fit = healthyTwin(g).humans[0] as Human;
  const at = (stageTurn: number) => {
    const h = g.humans[0] as Human;
    return fightScore(h, stageTurn).result;
  };

  it('is unchanged while Bitten, 0.75× (rounded) while Feverish, and 0 when Critical', () => {
    // Incubation 12: Bitten turns 0–3, Feverish 4–7, Critical 8+. (Night turns are weaker for everyone.)
    for (const turn of [0, 1, 2, 3]) expect(at(turn)).toBe(fightScore(fit, turn).result);
    for (const turn of [4, 5, 6, 7]) {
      const plain = fightScore(fit, turn).result;
      expect(plain).toBeGreaterThan(0);
      expect(at(turn)).toBe(Math.round(plain * INFECTION_RULES.stages.feverishFightMultiplier));
    }
    for (const turn of [8, 9, 11]) expect(at(turn)).toBe(0);
  });

  it('explains it in the working', () => {
    const h = g.humans[0] as Human;
    expect(fightScore(h, 5).formula).toMatch(/with a fever/);
    expect(fightScore(h, 9).formula).toMatch(/critically ill/);
  });
});

describe('sickness and resting', () => {
  const restedGain = (game: GameState): number => {
    const tired: GameState = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, stats: { ...h.stats, stamina: 10 } } : h,
      ),
    };
    const after = resolveTurn(tired, [], {}, ['h1']);
    return (human(after, 'h1')?.stats.stamina ?? 0) - 10;
  };

  it('gives back half the stamina once Feverish, rounded down', () => {
    const full = restedGain(healthyTwin(sick()));
    expect(full).toBeGreaterThan(1);
    expect(restedGain(sick({ bittenAtTurn: 0, incubation: 24 }))).toBe(full); // Bitten
    const fevered = sick({ bittenAtTurn: -5 }); // elapsed 5 of 12 at turn 0
    expect(restedGain(fevered)).toBe(Math.floor(full * 0.5));
    expect(restedGain(sick({ bittenAtTurn: -9 }))).toBe(Math.floor(full * 0.5)); // Critical too
  });
});

describe('sickness and jobs', () => {
  const critical = (): GameState => {
    const g = sick({ bittenAtTurn: -9 }); // elapsed 9 of 12 at turn 0
    return g;
  };
  const feverish = (): GameState => sick({ bittenAtTurn: -5 });

  it('refuses a missions order for a Critical survivor, not a Feverish one', () => {
    const c = critical();
    const loc = c.locations[0]?.id ?? '';
    expect(canAssign(c, 'h1', loc, 'visit')).toBe(
      'h1 is too sick.'.replace('h1', human(c, 'h1')?.info.firstName ?? ''),
    );
    expect(canAssign(feverish(), 'h1', loc, 'visit')).toBeNull();
  });

  /** A game with a Training Area and a Kitchen. */
  const withFacilities = (g: GameState): GameState => ({
    ...g,
    base: {
      ...g.base,
      facilities: ['trainingArea', 'kitchen'],
      builtAtTurn: { trainingArea: 0, kitchen: 0 },
      levels: { trainingArea: 1, kitchen: 1 },
    },
  });

  it('refuses training and cooking, and building', () => {
    const c = withFacilities(critical());
    const name = human(c, 'h1')?.info.firstName ?? '';
    expect(canTrain(c, 'h1')).toBe(`${name} is too sick.`);
    expect(canStartCooking(c, 'h1', [])).toBe(`${name} is too sick.`);
    const f = withFacilities(feverish());
    expect(canTrain(f, 'h1')).toBeNull();

    const materials = Object.fromEntries(CONSTRUCTION_MATERIALS.map((m) => [m, 999]));
    let stocked: GameState = { ...c };
    for (const [m, n] of Object.entries(materials)) {
      stocked = { ...stocked, baseInventory: addItem(stocked.baseInventory, m as never, n) };
    }
    const building = startBuilding(stocked, 'sleepingArea');
    expect(building.base.construction).toHaveLength(1);
    expect(canAssignBuilder(building, 'sleepingArea', 'h1')).toBe(`${name} is too sick.`);
    expect(canAssignBuilder(building, 'sleepingArea', 'h2')).toBeNull();
  });
});
