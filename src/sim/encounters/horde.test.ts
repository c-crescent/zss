import {
  HORDE_TRAIT_IDS,
  HORDE_TRAIT_RULES,
  HORDE_TRAITS,
  ITEMS,
  LOCATION_RULES,
  ZOMBIE_TIER_IDS,
  type HordeTraitId,
  type ItemId,
} from '@/content';
import { EVENT_RULES } from '@/content';
import { attackStrengthRange, eventsBetween, upcomingEvents, type ScheduledEvent } from '../events';
import { biteChance, rollBite } from '../infection';
import { generateLocations } from '../locations';
import { newGame } from '../newGame';
import { createRng } from '../rng';
import { deriveSeed } from '../seed';
import type { GameState } from '../state';
import { sharedGame, withoutTraits } from '../testing';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import type { Human } from '../humans';
import { alertChance, dodgeTarget, fightScore, fleeTarget } from './chances';
import { foeAt, rollHordeTraits, traitChanceFor, traitsOf, type Foe } from './horde';

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const foe = (traits: HordeTraitId[], more: Partial<Foe> = {}): Foe => ({
  traits,
  weather: null,
  ...more,
});
const people = withoutTraits(newGame('HORDE-T')).humans;
const party = people.slice(0, 2);
const NIGHT = 3; // the fourth turn of a day is Dark
const DAY = 1;

/** A survivor holding only this item, equipped. */
const armed = (h: Human, item: ItemId): Human => {
  const def = ITEMS[item];
  return {
    ...h,
    inventory: [
      { item, quantity: 1, durability: 'durability' in def ? def.durability : 1, equipped: true },
    ],
  };
};
const unarmed = (h: Human): Human => ({ ...h, inventory: [] });
const weapons = Object.entries(ITEMS)
  .filter(([, d]) => d.category === 'weapon')
  .map(([id, d]) => ({ id: id as ItemId, damage: 'damage' in d ? d.damage : 0 }));
const weak = weapons.find(
  (w) => w.damage > 0 && w.damage < HORDE_TRAIT_RULES.armoured.damageThreshold,
);
const strong = weapons.find((w) => w.damage >= HORDE_TRAIT_RULES.armoured.damageThreshold);

describe('the content', () => {
  it('has ten traits, a sentence for each, and only Siege is for the base alone', () => {
    expect(HORDE_TRAIT_IDS).toHaveLength(10);
    for (const id of HORDE_TRAIT_IDS) {
      expect(HORDE_TRAITS[id].name).not.toBe('');
      expect(HORDE_TRAITS[id].base).not.toBe('');
      expect(HORDE_TRAITS[id].weight).toBeGreaterThan(0);
      if (HORDE_TRAITS[id].where === 'any') expect(HORDE_TRAITS[id].visit).not.toBe('');
    }
    expect(HORDE_TRAIT_IDS.filter((id) => HORDE_TRAITS[id].where === 'base')).toEqual(['siege']);
  });

  it('makes bigger hordes likelier to have a trait', () => {
    const chances = ZOMBIE_TIER_IDS.map(traitChanceFor);
    expect(chances[0]).toBe(0);
    for (let i = 2; i < chances.length; i++) {
      expect(chances[i]).toBeGreaterThanOrEqual(chances[i - 1] ?? 0);
    }
  });
});

describe('rolling traits', () => {
  it('gives none, one or two different traits, repeatably, and Siege only at the base', () => {
    let siegeAtBase = 0;
    for (let i = 0; i < 300; i++) {
      const a = rollHordeTraits(createRng(deriveSeed(`T-${i}`, 'traits')), 1, true);
      expect(a).toEqual(rollHordeTraits(createRng(deriveSeed(`T-${i}`, 'traits')), 1, true));
      expect(a.length).toBeGreaterThanOrEqual(1);
      expect(a.length).toBeLessThanOrEqual(2);
      expect(new Set(a).size).toBe(a.length);
      if (a.includes('siege')) siegeAtBase++;
      expect(rollHordeTraits(createRng(deriveSeed(`T-${i}`, 'traits')), 1, false)).not.toContain(
        'siege',
      );
      expect(rollHordeTraits(createRng(deriveSeed(`T-${i}`, 'traits')), 0, true)).toEqual([]);
    }
    expect(siegeAtBase).toBeGreaterThan(0);
  });

  it('gives locations traits by their size: never with no zombies, sometimes with many', () => {
    const locs = Array.from({ length: 60 }, (_, i) =>
      generateLocations(`LT-${i}`, 3, LOCATION_RULES.count),
    ).flat();
    for (const l of locs) {
      if (l.hidden.zombies === 'none') expect(traitsOf(l)).toEqual([]);
      expect(l.hidden.traits ?? []).not.toContain('siege');
    }
    const withTraits = locs.filter((l) => traitsOf(l).length > 0);
    expect(withTraits.length).toBeGreaterThan(0);
    expect(new Set(withTraits.flatMap((l) => traitsOf(l))).size).toBeGreaterThan(5);
  });
});

describe('sneaking and fleeing', () => {
  it('lets lurkers keep a floor under the alert chance that only Awareness lowers', () => {
    const plain = alertChance('few', party, DAY).result;
    const lurk = alertChance('few', party, DAY, foe(['lurkers'])).result;
    expect(lurk).toBeGreaterThanOrEqual(HORDE_TRAIT_RULES.lurkers.minFloor);
    expect(lurk).toBeGreaterThanOrEqual(plain);
    const sharp = party.map((h) => ({ ...h, attributes: { ...h.attributes, speed: 20 } }));
    expect(alertChance('few', sharp, DAY, foe(['lurkers'])).result).toBeLessThanOrEqual(lurk);
  });

  it('turns the dark against the group with night stalkers: 20 points worse at night, no change by day', () => {
    const swing = 2 * 10;
    const plainNight = alertChance('overwhelming', party, NIGHT).result;
    const stalkNight = alertChance('overwhelming', party, NIGHT, foe(['nightStalkers'])).result;
    expect(stalkNight).toBeGreaterThanOrEqual(plainNight);
    expect(stalkNight - plainNight).toBeLessThanOrEqual(swing);
    expect(alertChance('overwhelming', party, DAY, foe(['nightStalkers'])).result).toBe(
      alertChance('overwhelming', party, DAY).result,
    );
  });

  it('makes runners 25 points harder to flee from, and rain 15 easier with weather-bound', () => {
    const plain = fleeTarget(party, DAY).result;
    expect(fleeTarget(party, DAY, foe(['runners'])).result).toBeCloseTo(plain - 25, 5);
    expect(fleeTarget(party, DAY, foe(['weatherBound'], { weather: 'rain' })).result).toBeCloseTo(
      plain + 15,
      5,
    );
    expect(fleeTarget(party, DAY, foe(['weatherBound'], { weather: 'heatWave' })).result).toBe(
      plain,
    );
    expect(fleeTarget(party, DAY, foe(['weatherBound'])).result).toBe(plain);
  });

  it('makes swarmers 20 points harder to dodge, never under 0', () => {
    const [a] = party;
    if (!a) throw new Error('no survivor');
    const plain = dodgeTarget(a).result;
    expect(dodgeTarget(a, foe(['swarmers'])).result).toBe(Math.max(0, plain - 20));
  });
});

describe('fighting', () => {
  const [a] = party;
  if (!a || !weak || !strong) throw new Error('fixtures');

  it('does nothing bare-handed against the armoured, and halves a weak weapon', () => {
    const bare = unarmed(a);
    expect(fightScore(bare, DAY, foe(['armoured'])).result).toBe(0);
    const w = armed(a, weak.id);
    const plain = fightScore(w, DAY).result;
    expect(fightScore(w, DAY, foe(['armoured'])).result).toBe(
      Math.round(plain * HORDE_TRAIT_RULES.armoured.weakMultiplier),
    );
    const s = armed(a, strong.id);
    expect(fightScore(s, DAY, foe(['armoured'])).result).toBe(fightScore(s, DAY).result);
  });

  it('makes night stalkers hit harder at night only, and heat help weather-bound dead', () => {
    const s = armed(a, strong.id);
    const plainNight = fightScore(s, NIGHT).result;
    expect(fightScore(s, NIGHT, foe(['nightStalkers'])).result).toBeLessThan(plainNight);
    expect(fightScore(s, DAY, foe(['nightStalkers'])).result).toBe(fightScore(s, DAY).result);
    expect(fightScore(s, DAY, foe(['weatherBound'], { weather: 'heatWave' })).result).toBeLessThan(
      fightScore(s, DAY).result,
    );
    expect(fightScore(s, DAY, foe(['weatherBound'], { weather: 'rain' })).result).toBe(
      fightScore(s, DAY).result,
    );
  });

  it('knocks runners’ attack on the base, but not a fight at a location', () => {
    const s = armed(a, strong.id);
    expect(fightScore(s, DAY, foe(['runners'], { base: true })).result).toBeLessThan(
      fightScore(s, DAY).result,
    );
    expect(fightScore(s, DAY, foe(['runners'])).result).toBe(fightScore(s, DAY).result);
  });
});

describe('bites from plague carriers', () => {
  const human = people[0];
  if (!human) throw new Error('no survivor');
  const wound = { threat: 150, damage: 30 };

  it('are likelier', () => {
    expect(biteChance(human, { ...wound, plague: true })).toBeGreaterThan(biteChance(human, wound));
  });

  it('are 50% likelier, and a bite turns someone just as slowly as any other', () => {
    expect(HORDE_TRAIT_RULES.plague.biteMultiplier).toBe(1.5);
    let compared = 0;
    for (let turn = 1; turn < 400; turn++) {
      const base: GameState = { ...sharedGame('PLAGUE'), turnsElapsed: turn };
      const plainGame = structuredClone(base);
      const plagueGame = structuredClone(base);
      const p = plainGame.humans[0];
      const q = plagueGame.humans[0];
      if (!p || !q) continue;
      const bit = rollBite(plainGame, p, wound);
      const bitToo = rollBite(plagueGame, q, { ...wound, plague: true });
      if (bit && bitToo && p.infection && q.infection) {
        expect(q.infection.incubation).toBe(p.infection.incubation);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(0);
  });
});

describe('a horde at a location', () => {
  /** A fresh game with h1 and h2 on a one-turn visit to a location holding this horde. */
  function visiting(zombies: 'many' | 'few', traits: HordeTraitId[], seed: string): GameState {
    const game = withoutTraits(newGame(seed));
    const first = game.locations[0];
    if (!first) throw new Error('no location');
    const location = {
      ...first,
      distance: 1,
      scouted: true,
      hidden: { ...first.hidden, zombies, traits, npc: null },
    };
    const humans = game.humans.map((h) =>
      h.id === 'h1' || h.id === 'h2'
        ? { ...armed(h, 'crowbar'), stats: { ...h.stats, health: 1_000_000 } } // so nobody dies
        : h,
    );
    let g: GameState = { ...game, humans, locations: [location, ...game.locations.slice(1)] };
    g = resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
    return {
      ...g,
      missions: g.missions.map((m) => ({ ...m, encounter: { threat: 100_000 } })),
    };
  }
  const durability = (g: GameState) =>
    g.humans.find((h) => h.id === 'h1')?.inventory[0]?.durability ?? 0;

  it('wears weapons twice as fast when it is made of brutes', () => {
    const plain = resolveTurn(visiting('many', [], 'BRUTE'));
    const brutes = resolveTurn(visiting('many', ['brutes'], 'BRUTE'));
    const start = durability(visiting('many', [], 'BRUTE'));
    const lostPlain = start - durability(plain);
    const lostBrutes = start - durability(brutes);
    expect(lostPlain).toBeGreaterThan(0);
    expect(lostBrutes).toBeGreaterThanOrEqual(lostPlain * 2);
    expect(lostBrutes).toBeLessThanOrEqual(lostPlain * 2 + 1); // rounded up
  });

  it('can call more of the dead when it screams, and not otherwise', () => {
    let grew = 0;
    for (let i = 0; i < 40; i++) {
      const g = visiting('many', ['screamers'], `SCREAM-${i}`);
      const before = g.missions[0]?.encounter?.threat ?? 0;
      const after = resolveTurn(g).missions[0]?.encounter?.threat ?? 0;
      const plain =
        resolveTurn(visiting('many', [], `SCREAM-${i}`)).missions[0]?.encounter?.threat ?? 0;
      expect(before).toBe(100_000);
      if (after > plain) {
        grew++;
        expect(after - plain).toBe(HORDE_TRAIT_RULES.screamers.extraThreat);
      }
    }
    expect(grew).toBeGreaterThan(0);
    expect(grew).toBeLessThan(40);
  });

  it('is cleared of its traits when the horde is wiped out', () => {
    const g = visiting('few', ['runners'], 'WIPE');
    const wiped = {
      ...g,
      missions: g.missions.map((m) => ({ ...m, encounter: { threat: 1 } })),
    };
    const after = resolveTurn(wiped);
    const loc = after.locations.find((l) => l.id === g.locations[0]?.id);
    expect(loc?.hidden.zombies).toBe('none');
    expect(traitsOf(loc ?? g.locations[0] ?? ({} as never))).toEqual([]);
    expect(foeAt(after, loc ?? ({} as never)).traits).toEqual([]);
  });
});

describe('a horde at the base', () => {
  const horde = (e: ScheduledEvent) => e.kind === 'horde';
  const yearOf = (seed: string) => eventsBetween(seed, 0, 12 * PERIOD);
  /** The first horde attack (and its seed) whose traits are exactly these. */
  function find(traits: HordeTraitId[]) {
    for (let i = 0; i < 400; i++) {
      const seed = `BASEH-${i}`;
      const e = yearOf(seed).find(
        (x) =>
          horde(x) &&
          (x.wave?.number ?? 1) === 1 &&
          x.traits?.length === traits.length &&
          traits.every((t) => x.traits?.includes(t)),
      );
      if (e) return { seed, event: e };
    }
    throw new Error(`no horde with ${traits.join()}`);
  }
  const before = (seed: string, turn: number, staticDefence: number): GameState => {
    const game = withoutTraits(newGame(seed));
    return { ...game, turnsElapsed: turn - 1, base: { ...game.base, staticDefence } };
  };

  it('tears down the wall faster when brutes lead it', () => {
    const { seed, event } = find(['brutes']);
    const after = resolveTurn(before(seed, event.turn, 100_000));
    expect(100_000 - after.base.staticDefence).toBe(
      Math.ceil((event.strength ?? 0) * HORDE_TRAIT_RULES.brutes.baseWallLoss),
    );
  });

  it('climbs over a quarter of the wall when it swarms', () => {
    const { seed, event } = find(['swarmers']);
    const after = resolveTurn(before(seed, event.turn, 100_000));
    expect(100_000 - after.base.staticDefence).toBe(
      Math.floor((event.strength ?? 0) * HORDE_TRAIT_RULES.swarmers.baseWallShare),
    );
  });

  it('comes in stronger when screamers lead it', () => {
    const { seed, event } = find(['screamers']);
    const after = resolveTurn(before(seed, event.turn, 100_000));
    expect(100_000 - after.base.staticDefence).toBe(
      Math.round((event.strength ?? 0) * HORDE_TRAIT_RULES.screamers.baseStrengthMultiplier),
    );
  });

  it('comes as a siege: two or three waves a turn apart that add up to a bit more than one attack', () => {
    const { seed, event } = find(['siege']);
    const waves = yearOf(seed).filter((e) => e.wave && e.turn >= event.turn);
    const mine = waves.filter((e) => e.turn - (e.wave?.number ?? 1) + 1 === event.turn);
    expect(mine.length).toBeGreaterThanOrEqual(HORDE_TRAIT_RULES.siege.waves.min);
    expect(mine.length).toBeLessThanOrEqual(HORDE_TRAIT_RULES.siege.waves.max);
    expect(mine.map((e) => e.wave?.number)).toEqual(mine.map((_, i) => i + 1));
    expect(mine.every((e) => e.wave?.of === mine.length)).toBe(true);
    const total = mine.reduce((sum, e) => sum + (e.strength ?? 0), 0);
    const range = attackStrengthRange('horde', event.turn);
    const k = HORDE_TRAIT_RULES.siege.totalMultiplier;
    expect(total).toBeGreaterThanOrEqual(Math.round(range.min * k));
    expect(total).toBeLessThanOrEqual(Math.round(range.max * k));
    // The base takes each wave in turn, and the wall stays down between them.
    let game = before(seed, event.turn, 100_000);
    const walls: number[] = [];
    for (let i = 0; i < mine.length; i++) {
      game = resolveTurn(game);
      walls.push(game.base.staticDefence);
    }
    expect(walls.every((w, i) => i === 0 || w < (walls[i - 1] ?? 0))).toBe(true);
  });

  it('is not shown by the Watchtower when lurkers hide in it, and has no warning', () => {
    const { seed, event } = find(['lurkers']);
    const start = before(seed, event.turn - 3, 100_000);
    const watched: GameState = {
      ...start,
      base: { ...start.base, facilities: [...start.base.facilities, 'watchtower'] },
    };
    expect(upcomingEvents(watched).some((e) => e.turn === event.turn)).toBe(false);
    let game = watched;
    for (let i = 0; i < 4; i++) game = resolveTurn(game);
    expect(game.log.some((e) => /From the watchtower: horde/.test(e.message))).toBe(false);
    expect(game.log.some((e) => /lurkers/.test(e.message))).toBe(true); // it still arrives, and says so
  });

  it('shows the Watchtower’s warning with its traits', () => {
    const { seed, event } = find(['runners']);
    const start = before(seed, event.turn - 3, 100_000);
    const watched: GameState = {
      ...start,
      base: { ...start.base, facilities: [...start.base.facilities, 'watchtower'] },
    };
    expect(upcomingEvents(watched).find((e) => e.turn === event.turn)?.traits).toEqual(['runners']);
    const game = resolveTurn(watched);
    expect(
      game.log.some((e) => /From the watchtower: horde attack \(runners\)/.test(e.message)),
    ).toBe(true);
  });
});
