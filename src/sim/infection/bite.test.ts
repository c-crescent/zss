import { produce } from 'immer';
import { INFECTION_RULES, SKILLS } from '@/content';
import { activeVisitAt, lootStack } from '../encounters';
import { eventsBetween } from '../events/schedule';
import { statMax, type Human } from '../humans';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { biteChance, incubationTurns, rollBite, timeLeftText, type Wound } from './bite';

/** h1, with exactly this Endurance skill (the linked attribute at 1). */
function withEndurance(game: GameState, endurance: number, id = 'h1'): Human {
  const found = game.humans.find((h) => h.id === id);
  if (!found) throw new Error('no such survivor');
  const attribute = SKILLS.endurance.attribute;
  return {
    ...found,
    attributes: { ...found.attributes, [attribute]: 1 },
    trainedSkills: { ...found.trainedSkills, endurance: endurance - 1 },
  };
}

const wound = (over: Partial<Wound> = {}): Wound => ({ threat: 100, damage: 0, ...over });

describe('biteChance', () => {
  const game = newGame('BITE');
  const plain = withEndurance(game, 1); // under 5: no Endurance reward

  it('is 6% a tier at no damage and no Endurance, up to the cap', () => {
    expect(biteChance(plain, wound({ threat: 50 }))).toBe(6);
    expect(biteChance(plain, wound({ threat: 100 }))).toBe(12); // Moderate
    expect(biteChance(plain, wound({ threat: 150 }))).toBe(18); // Many
    expect(biteChance(plain, wound({ threat: 250 }))).toBe(30); // Overwhelming
  });

  it('adds a point for every 10 damage, and 7 for fighting bare-handed', () => {
    expect(biteChance(plain, wound({ damage: 9 }))).toBe(12);
    expect(biteChance(plain, wound({ damage: 10 }))).toBe(13);
    expect(biteChance(plain, wound({ damage: 30 }))).toBe(15);
    expect(biteChance(plain, wound({ closeQuarters: true }))).toBe(19);
  });

  it('takes a point off for every 5 Endurance', () => {
    expect(biteChance(withEndurance(game, 4), wound())).toBe(12);
    expect(biteChance(withEndurance(game, 5), wound())).toBe(11);
    expect(biteChance(withEndurance(game, 14), wound())).toBe(10);
    expect(biteChance(withEndurance(game, 50), wound({ threat: 250 }))).toBe(20); // 30 − 10
  });

  it('stays between the minimum and the maximum', () => {
    const r = INFECTION_RULES.bite;
    expect(biteChance(withEndurance(game, 60), wound({ threat: 0 }))).toBe(r.minChance);
    expect(biteChance(plain, wound({ threat: 2000, damage: 500, closeQuarters: true }))).toBe(
      r.maxChance,
    );
  });

  it('uses whole percentages for odd threats', () => {
    // 70 threat = 1.4 tier points = 8.4 → 8
    expect(biteChance(plain, wound({ threat: 70 }))).toBe(8);
  });
});

describe('incubationTurns', () => {
  it('is the roll plus a turn for every 5 Endurance', () => {
    expect(incubationTurns(10, 0, 'leg')).toBe(10);
    expect(incubationTurns(10, 14, 'arm')).toBe(12);
    expect(incubationTurns(10, 50, 'leg')).toBe(20);
  });

  it('takes 30% off a body bite, rounded down, never below the minimum', () => {
    expect(incubationTurns(10, 0, 'body')).toBe(7);
    expect(incubationTurns(20, 0, 'body')).toBe(14);
    expect(incubationTurns(12, 25, 'body')).toBe(11); // 17 × 0.7 = 11.9
    expect(incubationTurns(5, 0, 'body')).toBe(INFECTION_RULES.incubation.minIncubation);
  });
});

describe('timeLeftText', () => {
  it('says hours under a day and days after', () => {
    expect(timeLeftText(2)).toBe('about 12 hours');
    expect(timeLeftText(4)).toBe('about 1 day');
    expect(timeLeftText(12)).toBe('about 3 days');
    expect(timeLeftText(0)).toBe('about 0 hours');
  });
});

/** Rolls h1's bite on `game` at `turn`, returning the new state. */
function roll(game: GameState, turn: number, w: Wound, id = 'h1'): GameState {
  return produce({ ...game, turnsElapsed: turn }, (draft) => {
    const human = draft.humans.find((h) => h.id === id);
    if (human) rollBite(draft, human, w);
  });
}
const infectionOf = (game: GameState, id = 'h1') =>
  game.humans.find((h) => h.id === id)?.infection ?? null;

describe('rollBite', () => {
  const game = newGame('ROLL');
  const bad = wound({ threat: 2000, damage: 100 }); // the 25% cap

  it('bites about as often as the chance says', () => {
    let bites = 0;
    const turns = 800;
    for (let t = 0; t < turns; t++) if (infectionOf(roll(game, t, bad))) bites++;
    expect(bites / turns).toBeGreaterThan(0.3);
    expect(bites / turns).toBeLessThan(0.4);
  });

  it('is the same for the same seed, turn and survivor', () => {
    for (let t = 0; t < 100; t++) {
      expect(infectionOf(roll(game, t, bad))).toEqual(infectionOf(roll(game, t, bad)));
    }
  });

  it('gives each survivor their own draws, however many are rolled', () => {
    for (let t = 0; t < 100; t++) {
      const alone = roll(game, t, bad, 'h1');
      const both = roll(roll(game, t, bad, 'h2'), t, bad, 'h1');
      expect(infectionOf(both, 'h1')).toEqual(infectionOf(alone, 'h1'));
    }
  });

  it('lands the bite now, in range, on a site with a log line', () => {
    const r = INFECTION_RULES.incubation;
    const sites = new Set<string>();
    let seen = 0;
    for (let t = 0; t < 1000; t++) {
      const next = roll(game, t, bad);
      const i = infectionOf(next);
      if (!i) continue;
      seen++;
      sites.add(i.site);
      expect(i.bittenAtTurn).toBe(t);
      expect(i.cutAttempted).toBe(false);
      expect(i.suppressedFor + i.suppressedTotal).toBe(0);
      expect(i.incubation).toBeGreaterThanOrEqual(r.minIncubation);
      expect(next.log.at(-1)?.message).toMatch(/was bitten (on the (arm|leg)|in the side)\. About/);
      expect(next.log.at(-1)?.tone).toBe('danger');
    }
    expect(seen).toBeGreaterThan(100);
    expect(sites).toEqual(new Set(['arm', 'leg', 'body']));
  });

  it('never touches the turns stream', () => {
    for (let t = 0; t < 50; t++) expect(roll(game, t, bad).rng).toBe(game.rng);
  });

  it('does not roll for the infected, the dead, or someone who lost no health', () => {
    const infected: GameState = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1'
          ? {
              ...h,
              infection: {
                bittenAtTurn: 0,
                incubation: 99,
                site: 'arm',
                cutAttempted: false,
                cleanAttempted: false,
                suppressedFor: 0,
                suppressedTotal: 0,
              },
            }
          : h,
      ),
    };
    const dead: GameState = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' ? { ...h, stats: { ...h.stats, health: 0 } } : h,
      ),
    };
    for (let t = 0; t < 300; t++) {
      expect(infectionOf(roll(infected, t, bad))?.incubation).toBe(99);
      expect(infectionOf(roll(dead, t, bad))).toBeNull();
      expect(infectionOf(roll(game, t, wound({ threat: 2000, damage: 0 })))).toBeNull();
    }
  });
});

const hordes = (seed: string) => eventsBetween(seed, 0, 60 * 4).filter((e) => e.kind === 'horde');
// Only the first raid is used, and a longer schedule is slow to roll now raids are frequent.
const raids = (seed: string) => eventsBetween(seed, 0, 90 * 4).filter((e) => e.kind === 'raid');

/** Just before `turn`: h1 alone at home, bare-handed, at full health; no Static Defence. */
function homeAlone(seed: string, turn: number, staticDefence = 0): GameState {
  const game = newGame(seed);
  const [h1] = game.humans;
  if (!h1) throw new Error('no survivor');
  const alone: Human = {
    ...h1,
    inventory: [],
    stats: { ...h1.stats, health: statMax(h1, 'health') },
  };
  return {
    ...game,
    turnsElapsed: turn - 1,
    base: { ...game.base, staticDefence },
    baseInventory: [],
    humans: [alone],
  };
}

describe('bites in the game', () => {
  it('a horde at the base can bite a bare-handed defender; raiders never do', () => {
    let hordeBites = 0;
    let hordeWounds = 0;
    for (let i = 0; i < 150; i++) {
      const seed = `BASE-${i}`;
      const horde = hordes(seed)[0];
      if (!horde) continue;
      // Static Defence soaks up all but 30: the lone defender is hurt, not killed.
      const after = resolveTurn(homeAlone(seed, horde.turn, (horde.strength ?? 0) - 30));
      const h1 = after.humans[0];
      if (!h1) continue; // the base fell or they died
      if (h1.stats.health < statMax(h1, 'health')) hordeWounds++;
      if (h1.infection) {
        hordeBites++;
        expect(h1.infection.bittenAtTurn).toBe(horde.turn);
        expect(after.log.some((e) => e.message.startsWith(`${h1.info.firstName} was bitten`))).toBe(
          true,
        );
      }
    }
    expect(hordeWounds).toBeGreaterThan(0);
    expect(hordeBites).toBeGreaterThan(0);
    expect(hordeBites).toBeLessThan(hordeWounds);

    let raidWounds = 0;
    for (let i = 0; i < 150; i++) {
      const seed = `BASE-${i}`;
      const raid = raids(seed)[0];
      if (!raid) continue;
      const h1 = resolveTurn(homeAlone(seed, raid.turn)).humans[0];
      if (!h1) continue;
      if (h1.stats.health < statMax(h1, 'health')) raidWounds++;
      expect(h1.infection).toBeNull();
    }
    expect(raidWounds).toBeGreaterThan(0);
  });

  /** h1 and h2, bare-handed, sent to the first location (made overwhelming) and left there. */
  function onSiteBareHanded(seed: string): GameState {
    const game = newGame(seed);
    const first = game.locations[0];
    if (!first) throw new Error('no location');
    const stripped: GameState = {
      ...game,
      humans: game.humans.map((h) => ({ ...h, inventory: [] })),
      locations: [
        { ...first, distance: 1, hidden: { ...first.hidden, zombies: 'overwhelming', npc: null } },
        ...game.locations.slice(1),
      ],
    };
    let g = resolveTurn(stripped, [
      { kind: 'visit', locationId: first.id, humanIds: ['h1', 'h2'] },
    ]);
    // A fight only starts when someone is heard looting: loot until the horde comes.
    for (let t = 0; t < 4 && !activeVisitAt(g, first.id); t++) g = resolveTurn(g);
    for (let k = 0; k < 8; k++) {
      const visit = activeVisitAt(g, first.id);
      if (!visit || visit.mission.encounter || visit.location.hidden.items.length === 0) break;
      g = lootStack(g, first.id, 0, 'h1', 1).state;
    }
    return g;
  }

  it('fights at a location bite some of the group, and only those who lost health', () => {
    let bitten = 0;
    for (let i = 0; i < 80; i++) {
      let g = onSiteBareHanded(`FIGHT-${i}`);
      g = resolveTurn(g); // the fight
      for (const h of g.humans) {
        if (!h.infection) continue;
        bitten++;
        expect(g.log.some((e) => e.message.startsWith(`${h.info.firstName} was bitten`))).toBe(
          true,
        );
        expect(h.stats.health).toBeLessThan(statMax(h, 'health'));
      }
    }
    expect(bitten).toBeGreaterThan(0);
  });

  it('leaves the turns stream alone: a survivor who is already infected makes no difference to it', () => {
    for (let i = 0; i < 20; i++) {
      const base = onSiteBareHanded(`LEAK-${i}`);
      const infected: GameState = {
        ...base,
        humans: base.humans.map((h) => ({
          ...h,
          infection: {
            bittenAtTurn: 0,
            incubation: 999,
            site: 'leg' as const,
            cutAttempted: false,
            cleanAttempted: false,
            suppressedFor: 0,
            suppressedTotal: 0,
          },
        })),
      };
      let a = base;
      let b = infected;
      for (let t = 0; t < 6; t++) {
        a = resolveTurn(a);
        b = resolveTurn(b);
        expect(b.rng).toBe(a.rng);
        expect(b.humans.map((h) => h.stats)).toEqual(a.humans.map((h) => h.stats));
      }
    }
  });
});
