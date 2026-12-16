import { ITEMS, SKILL_IDS, SKILLS, ZOMBIE_TIERS, type SkillId, type ZombieTierId } from '@/content';
import { addItem, countItem, ensureEquipped, skillValue, statMax, type Human } from '../humans';
import type { Location } from '../locations';
import { missionProgress, whereabouts } from '../missions';
import { newGame } from '../newGame';
import { createRng } from '../rng';
import { sharedGame, withDiceOf, withoutTraits } from '../testing';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  alertChance,
  blowDamage,
  chanceBelow,
  dodgeTarget,
  fightScore,
  fleeTarget,
  groupLuck,
  hordeThreat,
  isNight,
  mightDie,
  partyFightScore,
  teamwork,
} from './chances';
import { resolveEncounters } from './combat';
import { canLeave, canLoot, canLootAll, leaveLocation, lootAllOf, lootStack } from './loot';
import { activeVisitAt } from './party';

/** A survivor whose given skills have exactly these values (others at 1). */
function withSkills(h: Human, skills: Partial<Record<SkillId, number>>): Human {
  const attributes = {
    ...h.attributes,
    strength: 1,
    speed: 1,
    intelligence: 1,
    perception: 1,
    mental: 1,
    luck: 1,
  };
  const trainedSkills = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
  const human = { ...h, attributes, trainedSkills, inventory: [] as Human['inventory'] };
  for (const [skill, value] of Object.entries(skills) as [SkillId, number][]) {
    human.trainedSkills[skill] = value - attributes[SKILLS[skill].attribute];
  }
  // Strangers: no teamwork bonus unless a test sets relationships itself.
  human.info = {
    ...human.info,
    relationships: Object.fromEntries(Object.keys(h.info.relationships).map((id) => [id, 0])),
  };
  // Changing skills changes some maximums: start everyone full again.
  for (const stat of ['health', 'stamina', 'hunger', 'thirst'] as const) {
    human.stats = { ...human.stats, [stat]: statMax(human, stat) };
  }
  return human;
}

/**
 * A game where h1 and h2 (given skills) have just arrived at a location
 * 1 turn away with the given zombies and 5 rope + 3 bandages.
 */
function arrived(
  zombies: ZombieTierId,
  skills: Partial<Record<SkillId, number>> = {},
  seed = 'VISIT',
  startTurn = 0,
) {
  // Everything that matters here is set below, so seeds only need to differ in their dice.
  const game = {
    ...withDiceOf(withoutTraits(sharedGame('VISIT')), seed),
    turnsElapsed: startTurn,
  };
  const first = game.locations[0];
  if (!first) throw new Error('no location');
  const plainHidden = { ...first.hidden }; // no horde traits: plain numbers
  delete plainHidden.traits;
  const location: Location = {
    ...first,
    distance: 1,
    scouted: false,
    hidden: {
      ...plainHidden,
      zombies,
      items: addItem(addItem([], 'cookbook', 5), 'bandages', 3),
      npc: null,
    },
  };
  const humans = game.humans.map((h) => withSkills(h, skills));
  let g: GameState = { ...game, humans, locations: [location, ...game.locations.slice(1)] };
  g = resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
  return { game: g, locationId: location.id };
}

const visitOf = (game: GameState, locationId: string) => {
  const v = activeVisitAt(game, locationId);
  if (!v) throw new Error('not on site');
  return v;
};

describe('visiting', () => {
  it('takes the full distance to get there, then stays until sent home', () => {
    const game = newGame('VISIT');
    const first = game.locations[0];
    if (!first) throw new Error('no location');
    let g: GameState = {
      ...game,
      locations: [{ ...first, distance: 2, scouted: false }, ...game.locations.slice(1)],
    };
    g = resolveTurn(g, [{ kind: 'visit', locationId: first.id, humanIds: ['h1'] }]);
    expect(whereabouts(g, [], 'h1')).toMatchObject({ phase: 'outbound', turnsLeftInPhase: 1 });
    g = resolveTurn(g); // arrived
    expect(activeVisitAt(g, first.id)).not.toBeNull();
    expect(g.locations[0]?.scouted).toBe(true); // they can see everything

    for (let i = 0; i < 10; i++) g = resolveTurn(g); // still there
    expect(whereabouts(g, [], 'h1')).toMatchObject({ phase: 'onSite', turnsLeft: null });

    g = leaveLocation(g, first.id);
    expect(whereabouts(g, [], 'h1')).toMatchObject({ phase: 'return', turnsLeft: 2 });
    g = resolveTurn(resolveTurn(g));
    expect(whereabouts(g, [], 'h1')).toEqual({ type: 'base' });
  });
});

describe('looting', () => {
  it('moves items from the location to a survivor who is there', () => {
    const { game, locationId } = arrived('none');
    const { state } = lootStack(game, locationId, 0, 'h1', 2); // 2 rope
    expect(countItem(state.humans[0]?.inventory ?? [], 'cookbook')).toBe(2);
    expect(countItem(state.locations[0]?.hidden.items ?? [], 'cookbook')).toBe(3);
  });

  it('takes a looted unique weapon out of the pool for good', () => {
    const { game, locationId } = arrived('none');
    const g: GameState = {
      ...game,
      locations: game.locations.map((l) =>
        l.id === locationId
          ? { ...l, hidden: { ...l.hidden, items: addItem([], 'heavensWill') } }
          : l,
      ),
    };
    const { state } = lootStack(g, locationId, 0, 'h1', 1);
    expect(state.uniquesLooted).toEqual(['heavensWill']);
    expect(lootStack(game, locationId, 0, 'h1', 1).state.uniquesLooted).toEqual([]); // not a unique
  });

  it('only works for survivors who are on site', () => {
    const { game, locationId } = arrived('none');
    expect(canLoot(game, locationId, 0, 'h3', 1)).toMatch(/isn’t here/);
  });

  it('never alerts anything when there are no zombies', () => {
    let { game } = arrived('none');
    const { locationId } = arrived('none');
    for (let i = 0; i < 5; i++) {
      const r = lootStack(game, locationId, 0, 'h1', 1);
      expect(r.alerted).toBe(false);
      game = r.state;
    }
  });

  it('alerts the horde, stops looting and blocks leaving', () => {
    const { game, locationId } = arrived('overwhelming'); // 100% − stealth 1 = 99%
    let state = game;
    let alerted = false;
    for (let i = 0; i < 5 && !alerted; i++)
      ({ state, alerted } = lootStack(state, locationId, 0, 'h1', 1));
    expect(alerted).toBe(true);
    const visit = visitOf(state, locationId);
    expect(visit.mission.encounter).toEqual({ threat: 250 });
    expect(canLoot(state, locationId, 0, 'h1', 1)).toMatch(/alerted/);
    expect(canLeave(state, locationId)).toMatch(/fight or flee/);
    expect(state.log.at(-1)?.message).toMatch(/horde is coming/);
  });

  describe('taking all similar (the same category)', () => {
    // Two medicines of different kinds with a cookbook between them.
    const mixed = (zombies: ZombieTierId) => {
      const { game, locationId } = arrived(zombies);
      const items = [
        { item: 'bandages' as const, quantity: 2 },
        { item: 'cookbook' as const, quantity: 2 },
        { item: 'sutureKit' as const, quantity: 1 },
      ];
      const g: GameState = {
        ...game,
        locations: game.locations.map((l) =>
          l.id === locationId ? { ...l, hidden: { ...l.hidden, items } } : l,
        ),
      };
      return { game: g, locationId };
    };
    const stored = (g: GameState, id: string) =>
      (g.locations.find((l) => l.id === id)?.hidden.items ?? []).map((s) => s.item);

    it('takes every item of the same kind, with no roll, when nothing can alert the horde', () => {
      const { game, locationId } = mixed('none');
      const state = lootAllOf(game, locationId, 'h1', 'medicine');
      expect(stored(state, locationId)).toEqual(['cookbook']);
      expect(countItem(state.humans[0]?.inventory ?? [], 'sutureKit')).toBe(1);
      expect(state.rng).toEqual(game.rng);
    });

    it('is offered where zombies are, rolling once per stack and stopping at an alert', () => {
      const { game, locationId } = mixed('overwhelming'); // 99% per pickup
      expect(canLootAll(game, locationId, 'h1', 'medicine')).toBeNull();
      const state = lootAllOf(game, locationId, 'h1', 'medicine');
      expect(state.rng).not.toEqual(game.rng);
      const alertedNow = visitOf(state, locationId).mission.encounter !== undefined;
      // Each stack taken was its own pickup: an alert stops the rest.
      expect(stored(state, locationId)).toEqual(
        alertedNow ? ['cookbook', 'sutureKit'] : ['cookbook'],
      );
    });

    it('is refused when nothing of that kind is left', () => {
      const { game, locationId } = mixed('none');
      expect(canLootAll(game, locationId, 'h1', 'food')).toMatch(/Nothing like that/);
    });
  });

  it('gives the same result for the same seed and actions', () => {
    const run = () => lootStack(arrived('many').game, arrived('many').locationId, 0, 'h1', 1);
    expect(run()).toEqual(run());
  });
});

describe('formulas', () => {
  const h = newGame('VISIT').humans[0] as Human;

  it('alert chance = (100% − tier stealth chance) − average Stealth, within 0–100', () => {
    const party = (stealth: number) => [withSkills(h, { stealth }), withSkills(h, { stealth })];
    expect(alertChance('few', party(5), 0).result).toBe(14); // 20 − 5 − luck 1
    expect(alertChance('moderate', party(10), 0).result).toBe(29); // 40 − 10 − 1
    expect(alertChance('overwhelming', party(20), 0).result).toBe(79);
    expect(alertChance('few', party(20), 0).result).toBe(2); // can't go below the tier's minimum
    for (const tier of ['moderate', 'many', 'excessive', 'overwhelming'] as const) {
      expect(alertChance(tier, party(100), 0).result).toBe(ZOMBIE_TIERS[tier].minAlertChance);
    }
    expect(alertChance('none', party(1), 0).result).toBe(0);
    expect(
      alertChance('few', [withSkills(h, { stealth: 4 }), withSkills(h, { stealth: 8 })], 0).working,
    ).toBe('max(2, 20 − 6 − 0 − 1)');
  });

  it('horde threat = 50 × tier', () => {
    expect(hordeThreat('few').result).toBe(50);
    expect(hordeThreat('many').result).toBe(150);
    expect(hordeThreat('overwhelming').result).toBe(250);
  });

  it('fight score = equipped weapon damage + skill, or bare hands (Unarmed + Strength)', () => {
    // Bare hands: Unarmed 7 + Strength 1.
    const fighter = withSkills(h, { unarmed: 7, meleeWeapons: 6, firearms: 4 });
    expect(fightScore(fighter, 0)).toMatchObject({ result: 8, working: '7 + 1' });
    // Carrying weapons isn't enough: only the equipped one counts.
    const carrying = { ...fighter, inventory: addItem(addItem([], 'crowbar'), 'pistol') };
    expect(fightScore(carrying, 0).result).toBe(8);
    const armed = { ...carrying, inventory: ensureEquipped(carrying.inventory) }; // the pistol
    const gun = ITEMS.pistol.damage;
    expect(fightScore(armed, 0)).toMatchObject({ result: gun + 4, working: `${gun} + 4` });
    expect(partyFightScore([fighter, armed], 0).result).toBe(8 + gun + 4);
  });

  it('doubles Galatine’s damage by day (morning, afternoon), not at evening or night', () => {
    const s = withSkills(h, { meleeWeapons: 8 });
    const knight = { ...s, inventory: ensureEquipped(addItem([], 'galatine')) };
    // Turns 0–3: morning, afternoon, evening, night.
    const sword = ITEMS.galatine.damage;
    expect(fightScore(knight, 0)).toMatchObject({
      result: sword * 2 + 8,
      working: `${sword} × 2 + 8`,
    });
    expect(fightScore(knight, 1).result).toBe(sword * 2 + 8);
    expect(fightScore(knight, 2)).toMatchObject({ result: sword + 8, working: `${sword} + 8` });
    expect(fightScore(knight, 3).result).toBe(Math.round((sword + 8) * 0.9)); // night's penalty, no boost
  });

  it('adds Lyudmila’s extra damage for the wielder’s age: +1 per 3 years, rounded down', () => {
    const base = ITEMS.lyudmila.damage;
    const rifle = (age: number) => ({
      ...withSkills(h, { firearms: 4 }),
      info: { ...h.info, age },
      inventory: ensureEquipped(addItem([], 'lyudmila')),
    });
    expect(fightScore(rifle(18), 0)).toMatchObject({
      result: base + 6 + 4,
      working: `${base} + 6 for age 18 + 4`,
    });
    expect(fightScore(rifle(34), 0).result).toBe(base + 11 + 4);
    expect(fightScore(rifle(65), 0).result).toBe(base + 21 + 4);
    // Other weapons ignore age.
    const crowbar = { ...rifle(65), inventory: ensureEquipped(addItem([], 'crowbar')) };
    expect(fightScore(crowbar, 0).result).toBe(
      ITEMS.crowbar.damage + skillValue(crowbar, 'meleeWeapons'),
    );
  });

  it('adds 10 damage per trauma to Post-Trauma, and shows why', () => {
    const base = ITEMS.postTrauma.damage;
    const shooter = (trauma: number) => ({
      ...withSkills(h, { firearms: 4 }),
      stats: { ...h.stats, trauma },
      inventory: ensureEquipped(addItem([], 'postTrauma')),
    });
    expect(fightScore(shooter(0), 0)).toMatchObject({ result: base + 4, working: `${base} + 4` });
    expect(fightScore(shooter(3), 0)).toMatchObject({
      result: base + 30 + 4,
      working: `${base} + 30 for trauma 3 + 4`,
    });
  });

  it('uses whichever weapon is equipped, even a weaker one', () => {
    const s = withSkills(h, { firearms: 3, meleeWeapons: 8 });
    const inventory = addItem(addItem([], 'baseballBat'), 'pistol');
    const bat = inventory.findIndex((x) => x.item === 'baseballBat');
    const withBat = {
      ...s,
      inventory: inventory.map((x, i) => (i === bat ? { ...x, equipped: true as const } : x)),
    };
    expect(fightScore(withBat, 0)).toMatchObject({
      result: ITEMS.baseballBat.damage + 8,
      working: `${ITEMS.baseballBat.damage} + 8`,
    });
  });

  it('fights with the equipped weapon even when bare hands would be better', () => {
    const brawler = withSkills(h, { meleeWeapons: 8 });
    const strong = {
      ...brawler,
      attributes: { ...brawler.attributes, strength: 8 },
      trainedSkills: { ...brawler.trainedSkills, unarmed: 10, meleeWeapons: 0 },
      inventory: ensureEquipped(addItem([], 'kitchenKnife')),
    };
    expect(fightScore(strong, 0)).toMatchObject({
      result: ITEMS.kitchenKnife.damage + 8,
      working: `${ITEMS.kitchenKnife.damage} + 8`,
    });
  });

  it('flee target = average Athletics (a vehicle adds nothing, and Reflexes does not count)', () => {
    const runner = withSkills(h, { reflexes: 10, athletics: 10 });
    expect(fleeTarget([runner], 0).result).toBe(11); // + luck 1
    expect(fleeTarget([withSkills(h, { reflexes: 40, athletics: 10 })], 0).result).toBe(11);
    const withCar = { ...runner, inventory: addItem([], 'familySedan') };
    expect(fleeTarget([withCar], 0).result).toBe(11);
    const slow = withSkills(h, { reflexes: 4, athletics: 4 });
    expect(fleeTarget([runner, slow], 0).result).toBe(8); // (10 + 4) ÷ 2 + luck 1
    expect(chanceBelow(26)).toBe(25); // rolls 1–25 are under 26
  });
});

/** Arrived at a location, and the horde alerted. */
function alerted(
  zombies: ZombieTierId,
  skills: Partial<Record<SkillId, number>>,
  seed = 'FIGHT',
  startTurn = 0,
) {
  const { game, locationId } = arrived(zombies, skills, seed, startTurn);
  const withHorde: GameState = {
    ...game,
    missions: game.missions.map((m) => ({
      ...m,
      encounter: { threat: hordeThreat(zombies).result },
    })),
  };
  return { game: withHorde, locationId, missionId: game.missions[0]?.id ?? '' };
}

describe('teamwork', () => {
  /** A two-person group whose relationships towards each other are `ab` and `ba` points. */
  const pair = (ab: number, ba: number, skills: Partial<Record<SkillId, number>> = {}) => {
    const [x, y] = newGame('TEAM').humans;
    if (!x || !y) throw new Error('need 2 survivors');
    const a = withSkills(x, skills);
    const b = withSkills(y, skills);
    a.info.relationships = { [b.id]: ab };
    b.info.relationships = { [a.id]: ba };
    return [a, b];
  };

  it('adds the tier bonus of every relationship in the group, both ways', () => {
    expect(teamwork(pair(10, 10)).result).toBe(0); // Distant both ways
    expect(teamwork(pair(25, 10)).result).toBe(1); // Acquaintance one way
    expect(teamwork(pair(50, 70)).result).toBe(2 + 3); // Friend + Close Friend
    expect(teamwork(pair(90, 90)).result).toBe(8); // Partners both ways
  });

  it('raises the group fight score', () => {
    // Unarmed 1 + Strength 1 = 2 each, + Friend both ways (2 + 2).
    expect(partyFightScore(pair(50, 50, { unarmed: 1 }), 0)).toMatchObject({
      result: 2 + 2 + 4,
      working: '2 + 2 + 4',
    });
  });

  it('raises the flee target', () => {
    // Athletics 10 each; + Partners both ways = 8.
    expect(fleeTarget(pair(90, 90, { reflexes: 5, athletics: 10 }), 0).result).toBe(19); // + luck 1
  });

  it('lowers the chance of alerting the horde', () => {
    // Moderate: 40 − Stealth 1 − Close Friend both ways (6) = 33.
    expect(alertChance('moderate', pair(70, 70, { stealth: 1 }), 0).result).toBe(32); // − luck 1
    expect(alertChance('moderate', pair(10, 10, { stealth: 1 }), 0).result).toBe(38);
  });

  it('only counts people in the group', () => {
    const [a] = pair(90, 90);
    expect(teamwork(a ? [a] : []).result).toBe(0);
  });
});

describe('luck', () => {
  const h = newGame('LUCK').humans[0] as Human;
  const lucky = (luck: number, skills: Partial<Record<SkillId, number>> = {}) => {
    const x = withSkills(h, skills);
    return { ...x, attributes: { ...x.attributes, luck } };
  };

  it('is the average Luck of everyone there', () => {
    expect(groupLuck([lucky(2), lucky(8)])).toMatchObject({ result: 5, working: '(2 + 8) ÷ 2' });
  });

  it('counts Sharkha’s Stealth bonus in the alert chance', () => {
    const quiet = lucky(5, { stealth: 1 });
    const archer = {
      ...quiet,
      inventory: [
        { item: 'sharkha' as const, quantity: 1, durability: 90, equipped: true as const },
      ],
    };
    const without = alertChance('moderate', [quiet, quiet], 0).result;
    expect(alertChance('moderate', [archer, quiet], 0).result).toBe(
      without - ITEMS.sharkha.skillBonus.stealth / 2, // the average rises by half the bonus
    );
  });

  it('lowers the alert chance and raises the flee target by the group’s average Luck', () => {
    const group = [lucky(4, { stealth: 1 }), lucky(6, { stealth: 1 })]; // average 5
    expect(alertChance('moderate', group, 0).result).toBe(40 - 1 - 0 - 5);
    const runners = [
      lucky(4, { reflexes: 5, athletics: 10 }),
      lucky(6, { reflexes: 5, athletics: 10 }),
    ];
    expect(fleeTarget(runners, 0).result).toBe(10 + 0 + 5);
  });

  it('adds each survivor’s own Luck to their dodge, not the group’s', () => {
    expect(dodgeTarget(lucky(9, { reflexes: 4 }))).toMatchObject({ result: 13, working: '4 + 9' });
    expect(dodgeTarget(lucky(1, { reflexes: 4 })).result).toBe(5);
  });

  it('counts the wielder’s Heaven’s Will: +20 Luck for the group and their dodge', () => {
    const wielding = (luck: number, skills: Partial<Record<SkillId, number>> = {}) => ({
      ...lucky(luck, skills),
      inventory: [
        { item: 'heavensWill' as const, quantity: 1, durability: 140, equipped: true as const },
      ],
    });
    expect(groupLuck([wielding(2), lucky(8)]).result).toBe(15); // (22 + 8) ÷ 2
    expect(dodgeTarget(wielding(9, { reflexes: 4 })).result).toBe(33);
  });
});

describe('fighting', () => {
  it('wipes out a horde whose threat the group can beat, clearing the location', () => {
    // Two fighters with Unarmed 20 each = 40; a few zombies = 50 threat.
    const setup = alerted('few', { unarmed: 20 });
    const { locationId } = setup;
    let { game } = setup;
    game = {
      ...game,
      humans: game.humans.map((h) => ({ ...h, inventory: addItem([], 'crowbar') })),
    };
    // Unarmed 20 + Strength 1 = 21 beats Melee Weapons 1 + crowbar 15 = 16, so 42 total:
    // 8 threat left after one turn...
    game = resolveTurn(game);
    expect(visitOf(game, locationId).mission.encounter?.threat).toBe(8);
    game = resolveTurn(game); // ...and gone the next
    expect(visitOf(game, locationId).mission.encounter).toBeUndefined();
    expect(game.locations[0]?.hidden.zombies).toBe('none');
    expect(canLoot(game, locationId, 0, 'h1', 1)).toBeNull();
  });

  it('deals what is left as damage split between the group, less Endurance, +1 trauma', () => {
    // Fight (1 + 1) × 2 = 4 vs threat 100 → 96 left → 48 each, minus Endurance 20 = 28.
    // Reflexes 1 + Luck 1 = 2: only a roll of 1 dodges, and this seed doesn't. Health is 52,
    // and fighting bare-handed first costs each their fight score (2).
    const { game } = alerted('moderate', { unarmed: 1, reflexes: 1, endurance: 20 });
    const after = resolveTurn(game);
    for (const id of ['h1', 'h2']) {
      const h = after.humans.find((x) => x.id === id);
      expect(h?.stats.health).toBe(52 - 2 - 28);
      expect(h?.stats.trauma).toBe(1);
    }
    expect(visitOf(after, game.missions[0]?.locationId ?? '').mission.encounter?.threat).toBe(96);
  });

  it('lets a good dodger avoid the damage some of the time', () => {
    // Reflexes 20: dodges when a d100 rolls 1–19 (19%). Over many runs some hit, some miss.
    let dodged = 0;
    for (let i = 0; i < 200; i++) {
      const { game } = alerted('few', { unarmed: 1, reflexes: 20, endurance: 1 }, `DODGE-${i}`);
      const h1 = resolveTurn(game).humans.find((h) => h.id === 'h1');
      if (h1?.stats.trauma === 0) dodged++;
    }
    expect(dodged).toBeGreaterThan(15);
    expect(dodged).toBeLessThan(70);
  });

  it('does not hurt survivors whose Endurance soaks up the whole share', () => {
    // Few: 50 − (21 + 21) = 8 left → 4 each, minus Endurance 20 → no damage, no trauma.
    const { game } = alerted('few', { unarmed: 20, endurance: 20, reflexes: 1 });
    const after = resolveTurn(game);
    for (const id of ['h1', 'h2'])
      expect(after.humans.find((h) => h.id === id)?.stats.trauma).toBe(0);
  });
});

describe('fleeing', () => {
  it('escapes about as often as the flee chance says, then heads home', () => {
    // Athletics 30 → under 30: 29%.
    let escaped = 0;
    for (let i = 0; i < 300; i++) {
      const { game, missionId, locationId } = alerted(
        'excessive',
        { athletics: 30, endurance: 20 },
        `FLEE-${i}`,
      );
      const after = resolveTurn(game, [], { [missionId]: 'flee' });
      const mission = after.missions.find((m) => m.id === missionId);
      if (mission && !mission.encounter) {
        escaped++;
        expect(mission.leftSiteAtTurn).toBe(game.turnsElapsed + 1);
        expect(activeVisitAt(after, locationId)).toBeNull(); // on the way home
      }
    }
    expect(escaped / 300).toBeGreaterThan(0.2);
    expect(escaped / 300).toBeLessThan(0.38);
  });

  it('fights anyway when the escape fails', () => {
    // Flee target 3 (only rolls of 1 or 2 escape), so nearly every try fails.
    let failures = 0;
    for (let i = 0; i < 20; i++) {
      const skills = { reflexes: 1, athletics: 1, unarmed: 5, endurance: 20 };
      const { game, missionId, locationId } = alerted('moderate', skills, `CAUGHT-${i}`);
      const after = resolveTurn(game, [], { [missionId]: 'flee' });
      const encounter = activeVisitAt(after, locationId)?.mission.encounter;
      if (!encounter) continue; // one of the rare escapes
      failures++;
      expect(encounter.threat).toBe(100 - 12); // fought with (5 + 1) × 2
    }
    expect(failures).toBeGreaterThan(15);
  });
});

describe('deaths', () => {
  it('removes a survivor at 0 health, leaving their items at the location', () => {
    const { game, locationId } = arrived('none');
    const hurt: GameState = {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, stats: { ...h.stats, health: 0 }, inventory: addItem([], 'pistol') }
          : h,
      ),
    };
    const after = resolveTurn(hurt);
    expect(after.humans.some((h) => h.id === 'h1')).toBe(false);
    expect(countItem(after.locations[0]?.hidden.items ?? [], 'pistol')).toBe(1);
    expect(after.fallen).toEqual([
      expect.objectContaining({ cause: 'Died of their wounds', place: after.locations[0]?.name }),
    ]);
    expect(visitOf(after, locationId).mission.humanIds).toEqual(['h2']);
    for (const h of after.humans) expect(h.info.relationships.h1).toBeUndefined();
  });

  it('kills a survivor whose trauma reaches its maximum, at the base too', () => {
    const game = newGame('DEATH');
    const h1 = game.humans[0];
    if (!h1) throw new Error('no survivor');
    const broken = {
      ...h1,
      stats: { ...h1.stats, trauma: 99 },
      inventory: addItem([], 'cookbook', 2),
    };
    const after = resolveTurn({ ...game, humans: [broken, ...game.humans.slice(1)] });
    expect(after.humans).toHaveLength(game.humans.length - 1);
    expect(after.fallen[0]).toMatchObject({ cause: 'Overcome by trauma', place: 'Base' });
    expect(countItem(after.baseInventory, 'cookbook')).toBe(
      countItem(game.baseInventory, 'cookbook') + 2,
    );
  });

  it('kills at 0 hunger or thirst, or maximum stress', () => {
    // No food, water or medicine anywhere, so nobody can save themselves.
    const fresh = newGame('DEATH');
    const game = {
      ...fresh,
      baseInventory: [],
      humans: fresh.humans.map((h) => ({ ...h, inventory: [] })),
    };
    const [a, b, c] = game.humans;
    if (!a || !b || !c) throw new Error('need 3 survivors');
    const after = resolveTurn({
      ...game,
      humans: [
        { ...a, stats: { ...a.stats, hunger: 0 } },
        { ...b, stats: { ...b.stats, thirst: 0 } },
        { ...c, stats: { ...c.stats, stress: 99 } },
        ...game.humans.slice(3),
      ],
    });
    expect(after.fallen.map((f) => f.cause)).toEqual([
      'Starved',
      'Died of thirst',
      'Broke under the stress',
    ]);
  });

  it('ends a visit if everyone on it dies', () => {
    const { game } = arrived('none');
    const after = resolveTurn({
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1' || h.id === 'h2' ? { ...h, stats: { ...h.stats, health: 0 } } : h,
      ),
    });
    expect(after.missions).toEqual([]);
  });
});

describe('saves', () => {
  it('saves and loads an encounter, the log and the fallen', () => {
    const { game } = alerted('many', { unarmed: 1, reflexes: 1, endurance: 1 });
    const after = resolveTurn(game);
    expect(deserialize(serialize(after))).toEqual(after);
  });
});

describe('progress while on site', () => {
  it('has no fixed end until the group leaves', () => {
    const { game } = arrived('none');
    const m = game.missions[0];
    if (!m) throw new Error('no mission');
    expect(missionProgress(m, 1, game.turnsElapsed)).toEqual({
      phase: 'onSite',
      turnsLeftInPhase: null,
      turnsLeft: null,
    });
    expect(skillValue(game.humans[0] as Human, 'stealth')).toBe(1);
  });
});

describe('weapon wear in fights', () => {
  /** An alerted horde, with h1 given these weapons (the first usable one equipped). */
  const armed = (weapons: Human['inventory']) => {
    const { game, locationId } = alerted('moderate', { meleeWeapons: 10 }); // survivable
    return {
      locationId,
      game: {
        ...game,
        humans: game.humans.map((h) =>
          h.id === 'h1' ? { ...h, inventory: ensureEquipped(weapons) } : h,
        ),
      },
    };
  };
  const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1');

  it('does not wear more than the horde could absorb, however big the group', () => {
    const { game } = armed([{ item: 'crowbar', quantity: 1, durability: 100 }]);
    const score = fightScore(h1(game) as Human, 0).result;
    const crowd = {
      ...game,
      humans: game.humans.map((h) => ({
        ...h,
        inventory: ensureEquipped([{ item: 'crowbar' as const, quantity: 1, durability: 100 }]),
      })),
    };
    const total = crowd.humans.reduce((s, h) => s + fightScore(h, 0).result, 0);
    const wear = crowd.humans.reduce(
      (s, h) =>
        s +
        (100 -
          (resolveTurn(crowd).humans.find((x) => x.id === h.id)?.inventory[0]?.durability ?? 0)),
      0,
    );
    expect(wear).toBeLessThanOrEqual(total);
    expect(wear).toBeGreaterThan(0);
    expect(score).toBeGreaterThan(0);
  });

  it('wears the equipped weapon by the fight score it dealt', () => {
    const { game } = armed([{ item: 'crowbar', quantity: 1, durability: 100 }]);
    const score = fightScore(h1(game) as Human, 0).result; // crowbar + Melee 10
    expect(score).toBe(ITEMS.crowbar.damage + 10);
    const next = resolveTurn(game);
    expect(h1(next)?.inventory[0]?.durability).toBe(100 - score);
    expect(h1(next)?.inventory[0]?.equipped).toBe(true);
  });

  it('fights at full strength with a nearly broken weapon, then breaks it and equips the next', () => {
    const { game } = armed([
      { item: 'crowbar', quantity: 1, durability: 5 },
      { item: 'kitchenKnife', quantity: 1, durability: 30 },
    ]);
    const before = partyFightScore(
      game.humans.filter((h) => h.id === 'h1' || h.id === 'h2'),
      0,
    ).result;
    const next = resolveTurn(game);
    const [crowbar, knife] = h1(next)?.inventory ?? [];
    expect(crowbar?.durability).toBe(0);
    expect(crowbar?.equipped).toBeUndefined();
    expect(knife?.equipped).toBe(true);
    expect(
      next.log.some((e) => /Crowbar broke\. They switched to their Kitchen Knife/.test(e.message)),
    ).toBe(true);
    // The horde took the crowbar's full score this turn.
    const threat = (game.missions[0]?.encounter?.threat ?? 0) - before;
    expect(next.missions[0]?.encounter?.threat).toBe(Math.max(0, threat));
  });

  it('restores 10 health to whoever fights with Red Rain, every turn, and logs it', () => {
    const { game } = armed([{ item: 'redRain', quantity: 1, durability: 85 }]);
    const hurt = {
      ...game,
      humans: game.humans.map((x) =>
        x.id === 'h1' ? { ...x, stats: { ...x.stats, health: 30 } } : x,
      ),
    };
    const next = resolveTurn(hurt);
    expect(
      next.log.some((e) => /Red Rain \(Flamethrower\) restored 10 health/.test(e.message)),
    ).toBe(true);
    // Only h1 carries it; the others' log lines don't mention it.
    expect(next.log.filter((e) => /restored/.test(e.message))).toHaveLength(1);
    // +10 for the fight, then at most the horde's hit lands.
    expect(h1(next)?.stats.health).toBeGreaterThanOrEqual(30 + 10 - 100);
  });

  it('falls back to bare hands once every weapon is broken; bare hands never wear', () => {
    const { game } = armed([{ item: 'kitchenKnife', quantity: 1, durability: 1 }]);
    const next = resolveTurn(game);
    expect(h1(next)?.inventory[0]?.durability).toBe(0);
    expect(fightScore(h1(next) as Human, 0).formula).toMatch(/bare hands/);
  });
});

describe('fighting bare-handed', () => {
  /** An alerted 'few' horde (threat 50); h1 has this health and Unarmed 9 (score 10), h2 none. */
  const brawl = (health: number) => {
    const { game, locationId } = alerted('few', { unarmed: 9, reflexes: 1, endurance: 30 });
    return {
      locationId,
      game: {
        ...game,
        humans: game.humans.map((h) =>
          h.id === 'h1' ? { ...h, stats: { ...h.stats, health } } : h,
        ),
      },
    };
  };
  const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1');

  it('costs the fight score in health instead of durability', () => {
    const { game } = brawl(40);
    expect(fightScore(h1(game) as Human, 0).result).toBe(10); // Unarmed 9 + Strength 1
    expect(h1(resolveTurn(game))?.stats.health).toBe(30); // Endurance 30 soaks the horde's share
  });

  it('never takes them below 1 health', () => {
    const { game } = brawl(4);
    expect(h1(resolveTurn(game))?.stats.health).toBe(1);
  });

  it('kills a survivor already at 1, after their blows land', () => {
    const { game, locationId } = brawl(1);
    const next = resolveTurn(game);
    expect(h1(next)).toBeUndefined();
    expect(next.fallen.some((f) => f.name.startsWith(h1(game)?.info.firstName ?? '?'))).toBe(true);
    // Threat 50 − (10 + 10 from both, + teamwork 0) = 30: h1's blows still counted.
    expect(activeVisitAt(next, locationId)?.mission.encounter?.threat).toBe(30);
  });
});

describe('night', () => {
  const NIGHT = 3; // the fourth slot of day 1
  const DAY_TURN = 0;
  const [a, b] = newGame('NIGHT').humans;
  if (!a || !b) throw new Error('need 2 survivors');
  const party = [
    withSkills(a, { stealth: 5, reflexes: 10, athletics: 10, unarmed: 20 }),
    withSkills(b, { stealth: 5, reflexes: 10, athletics: 10, unarmed: 20 }),
  ];

  it('only the night slot counts', () => {
    expect([0, 1, 2, 3, 4, 7].map(isNight)).toEqual([false, false, false, true, false, true]);
  });

  it('makes the horde 10 points less likely to notice, and says so', () => {
    const day = alertChance('moderate', party, DAY_TURN);
    const night = alertChance('moderate', party, NIGHT);
    expect(night.result).toBe(day.result - 10);
    expect(night.formula).toContain('dark');
    expect(night.working).toMatch(/− 10\)$/);
    expect(day.formula).not.toContain('dark');
    // Still within 0–100.
    const sneaky = party.map((h) => withSkills(h, { stealth: 20 }));
    expect(alertChance('few', sneaky, NIGHT).result).toBe(2); // the Few minimum
    expect(alertChance('none', sneaky, NIGHT).result).toBe(0);
    expect(alertChance('none', party, NIGHT).result).toBe(0);
  });

  it('makes fleeing 10 points likelier', () => {
    const day = fleeTarget(party, DAY_TURN);
    const night = fleeTarget(party, NIGHT);
    expect(night.result).toBe(day.result + 10);
    expect(chanceBelow(night.result)).toBe(chanceBelow(day.result) + 10);
    expect(night.working).toMatch(/\+ 10$/);
  });

  it('cuts every survivor’s fight score by 10%, rounded', () => {
    for (const h of party) {
      const day = fightScore(h, DAY_TURN);
      const night = fightScore(h, NIGHT);
      expect(night.result).toBe(Math.round(day.result * 0.9));
      expect(night.formula).toContain('× 0.9 in the dark');
    }
    const day = partyFightScore(party, DAY_TURN).result;
    const night = partyFightScore(party, NIGHT).result;
    expect(night).toBeLessThan(day);
    expect(night).toBe(party.reduce((sum, h) => sum + fightScore(h, NIGHT).result, 0));
  });

  it('weakens the group’s blows in a fight at night', () => {
    const hit = (startTurn: number) => {
      const setup = alerted('few', { unarmed: 20 }, 'FIGHT', startTurn);
      const next = resolveTurn(setup.game); // resolved on turn startTurn + 1
      return visitOf(next, setup.locationId).mission.encounter?.threat;
    };
    // Same fighters, same horde: only the time of day differs.
    expect(hit(0)).toBe(8); // turn 1, afternoon: 2 × 21 = 42 of 50
    expect(hit(2)).toBe(12); // turn 3, night: 2 × round(21 × 0.9) = 2 × 19 = 38 of 50
  });
});

describe('blowDamage', () => {
  const tough = withSkills(newGame('BLOW').humans[0] as Human, { endurance: 12 });

  it('is the share of the threat less Endurance, never below 0', () => {
    expect(blowDamage(tough, 50)).toBe(38);
    expect(blowDamage(tough, 12)).toBe(0);
    expect(blowDamage(tough, 5)).toBe(0);
  });

  it('gets less from Endurance against swarmers', () => {
    expect(blowDamage(tough, 50, { traits: ['swarmers'], weather: null })).toBeGreaterThan(
      blowDamage(tough, 50),
    );
  });
});

describe('mightDie', () => {
  /** h1 and h2 facing `threat`, with this much health each, armed or not. */
  const facing = (threat: number, health: [number, number], armed: boolean): GameState => {
    const { game } = arrived('many', { endurance: 5 });
    return {
      ...game,
      missions: game.missions.map((m) => ({ ...m, encounter: { threat } })),
      humans: game.humans.map((h, i) => ({
        ...h,
        inventory: armed ? ensureEquipped(addItem([], 'crowbar')) : [],
        stats: { ...h.stats, health: health[i] ?? h.stats.health },
      })),
    };
  };
  const warned = (g: GameState, threat: number) =>
    mightDie(
      g.humans.filter((h) => h.id !== 'h3'),
      g.turnsElapsed,
      threat,
    ).map((h) => h.id);

  it('names only those whose health a full blow would use up', () => {
    const g = facing(400, [10, 400], true);
    expect(warned(g, 400)).toEqual(['h1']);
  });

  it('names nobody when the group is strong enough to finish it', () => {
    expect(warned(facing(5, [10, 10], true), 5)).toEqual([]);
  });

  it('names someone bare-handed at 1 health whatever the threat', () => {
    expect(warned(facing(1, [1, 50], false), 1)).toEqual(['h1']);
  });

  it('never misses a death: everyone who dies in the fight was named', () => {
    let deaths = 0;
    let seed = 0;
    for (const armed of [true, false])
      for (const threat of [5, 40, 90, 160, 300])
        for (const health of [1, 15, 40, 80]) {
          const g = facing(threat, [health, 60], armed);
          const named = warned(g, threat);
          const after = structuredClone(g);
          resolveEncounters(after, createRng(++seed), {});
          for (const h of after.humans.filter((x) => x.stats.health <= 0)) {
            deaths++;
            expect(named).toContain(h.id);
          }
        }
    expect(deaths).toBeGreaterThan(0);
  });
});
