import {
  NPC_RULES,
  RELATIONSHIP_RULES,
  SKILL_IDS,
  SKILLS,
  type NpcAttitudeId,
  type SkillId,
  type ZombieTierId,
} from '@/content';
import { addItem, generateHuman, type Human } from '../humans';
import type { Location, Npc } from '../locations';
import { newGame } from '../newGame';
import { createRng } from '../rng';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { canLeave, canLoot, canLootAll, leaveLocation, lootBlock, lootStack } from './loot';
import { fightScore } from './chances';
import { activeVisitAt } from './party';
import {
  acceptNpc,
  canRecruitNpc,
  declineNpc,
  attackNpc,
  intimidateChance,
  intimidateNpc,
  persuadeChance,
  persuadeNpc,
} from './recruitNpc';

/** `h` with `skill` at exactly `value` (its attribute set to 1, the rest trained) and Luck 1. */
function withSkill(h: Human, skill: SkillId, value: number): Human {
  const attribute = SKILLS[skill].attribute;
  return {
    ...h,
    attributes: { ...h.attributes, luck: 1, [attribute]: 1 },
    trainedSkills: { ...h.trainedSkills, [skill]: Math.max(0, value - 1) },
  };
}
const withCharm = (h: Human, charm: number) => withSkill(h, 'charm', charm);

/** h1 and h2 have just arrived at a location 1 turn away where an NPC waits. */
function arrived(
  attitude: NpcAttitudeId,
  seed = 'NPC',
  charm?: number,
  zombies: ZombieTierId = 'none',
  intimidate?: number,
) {
  const game = newGame(seed);
  const first = game.locations[0];
  if (!first) throw new Error('no location');
  const npc: Npc = { human: generateHuman(`npc-${first.id}`, createRng(7), new Set()), attitude };
  const location: Location = {
    ...first,
    distance: 1,
    hidden: { ...first.hidden, zombies, npc },
  };
  let humans = game.humans;
  if (charm !== undefined) humans = humans.map((h) => withCharm(h, charm));
  if (intimidate !== undefined) humans = humans.map((h) => withSkill(h, 'intimidate', intimidate));
  let g: GameState = { ...game, humans, locations: [location, ...game.locations.slice(1)] };
  g = resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
  return { game: g, locationId: location.id, npcId: npc.human.id };
}

const npcAt = (game: GameState, locationId: string) =>
  game.locations.find((l) => l.id === locationId)?.hidden.npc;

describe('recruiting other survivors', () => {
  it('a friendly survivor joins the visiting group, with relationships both ways', () => {
    const { game, locationId, npcId } = arrived('friendly');
    expect(canRecruitNpc(game, locationId, 'friendly')).toBeNull();
    const next = acceptNpc(game, locationId);
    expect(npcAt(next, locationId)).toBeNull();
    expect(next.humans.map((h) => h.id)).toContain(npcId);
    expect(activeVisitAt(next, locationId)?.mission.humanIds).toEqual(['h1', 'h2', npcId]);
    const recruit = next.humans.find((h) => h.id === npcId);
    for (const h of game.humans) {
      expect(recruit?.info.relationships[h.id]).toBeGreaterThanOrEqual(0);
      expect(next.humans.find((x) => x.id === h.id)?.info.relationships[npcId]).toBeDefined();
    }
    expect(next.log.at(-1)?.message).toMatch(/joined the group/);
  });

  it('equips the first of several weapons a joining survivor carries', () => {
    const { game, locationId, npcId } = arrived('friendly');
    const withWeapons = {
      ...game,
      locations: game.locations.map((l) =>
        l.id === locationId && l.hidden.npc
          ? {
              ...l,
              hidden: {
                ...l.hidden,
                npc: {
                  ...l.hidden.npc,
                  human: {
                    ...l.hidden.npc.human,
                    inventory: [
                      { item: 'kitchenKnife' as const, quantity: 1, durability: 30 },
                      { item: 'pistol' as const, quantity: 1, durability: 80 },
                    ],
                  },
                },
              },
            }
          : l,
      ),
    };
    const recruit = acceptNpc(withWeapons, locationId).humans.find((h) => h.id === npcId);
    expect(recruit?.inventory.find((s) => s.equipped)?.item).toBe('pistol'); // firearms first
  });

  it('travels home with the group', () => {
    const { game, locationId, npcId } = arrived('friendly');
    let g = leaveLocation(acceptNpc(game, locationId), locationId);
    for (let i = 0; i < 5; i++) g = resolveTurn(g);
    expect(g.missions).toHaveLength(0);
    expect(g.humans.map((h) => h.id)).toContain(npcId);
  });

  it('a turned-down friendly survivor stays put and won’t offer again', () => {
    const { game, locationId } = arrived('friendly');
    const next = declineNpc(game, locationId);
    expect(npcAt(next, locationId)?.declined).toBe(true);
    expect(canRecruitNpc(next, locationId, 'friendly')).toMatch(/won’t join/);
    expect(acceptNpc(next, locationId)).toBe(next);
  });

  it('the chance to persuade is the best Charm in the group, plus its average Luck', () => {
    const { game } = arrived('neutral');
    const [a, b] = game.humans;
    if (!a || !b) throw new Error('no humans');
    // Everyone here has Luck 1.
    expect(persuadeChance([withCharm(a, 5), withCharm(b, 12)]).result).toBe(13);
    expect(persuadeChance([withCharm(a, 80)]).result).toBe(81);
    const lucky = (h: Human, luck: number) => ({ ...h, attributes: { ...h.attributes, luck } });
    const party = [lucky(withCharm(a, 5), 20), lucky(withCharm(b, 12), 10)];
    expect(persuadeChance(party)).toEqual({
      formula: 'best Charm in the group + luck',
      working: 'best of 5, 12 + 15',
      result: 27,
      unit: '%',
    });
    expect(persuadeChance([lucky(withCharm(a, 95), 20)]).result).toBe(100); // never above 100
  });

  it('a neutral survivor joins on a good roll, and refuses for good on a bad one', () => {
    // Best Charm (80) + Luck 1 gives 81%: find a turn-stream position whose roll succeeds.
    const sure = arrived('neutral', 'NPC', 80);
    expect(persuadeChance(activeVisitAt(sure.game, sure.locationId)?.party ?? []).result).toBe(81);
    const yes = Array.from({ length: 20 }, (_, i) =>
      persuadeNpc({ ...sure.game, rng: i + 1 }, sure.locationId),
    ).find((r) => r.joined);
    expect(yes?.state.humans.map((h) => h.id)).toContain(sure.npcId);

    // Low Charm, and a turn-stream position whose roll fails.
    const hopeless = arrived('neutral', 'NPC', 1);
    const failing = Array.from({ length: 20 }, (_, i) => ({ ...hopeless.game, rng: i + 1 })).find(
      (g) => !persuadeNpc(g, hopeless.locationId).joined,
    );
    if (!failing) throw new Error('no failing roll');
    const no = persuadeNpc(failing, hopeless.locationId);
    expect(no.joined).toBe(false);
    expect(npcAt(no.state, hopeless.locationId)?.declined).toBe(true);
    expect(no.state.rng).not.toBe(failing.rng); // the roll used the turn stream
    expect(persuadeNpc(no.state, hopeless.locationId).state).toBe(no.state); // one try only
  });

  it('is repeatable for a seed', () => {
    const run = () => {
      const { game, locationId } = arrived('neutral', 'NPC-SEED', 15);
      return persuadeNpc(game, locationId).joined;
    };
    expect(run()).toBe(run());
  });

  describe('a hostile survivor blocks looting and leaving', () => {
    /** A hostile NPC guards a location holding one cookbook. */
    function guarded() {
      const { game, locationId } = arrived('hostile', 'NPC', undefined, 'none', 100);
      const g: GameState = {
        ...game,
        locations: game.locations.map((l) =>
          l.id === locationId
            ? { ...l, hidden: { ...l.hidden, items: addItem([], 'cookbook') } }
            : l,
        ),
      };
      return { game: g, locationId };
    }

    it('refuses every pickup while they are there', () => {
      const { game, locationId } = guarded();
      expect(lootBlock(game, locationId)).toMatch(/hostile.*scare them off or attack/);
      expect(canLoot(game, locationId, 0, 'h1', 1)).toMatch(/hostile/);
      expect(lootStack(game, locationId, 0, 'h1', 1).state).toBe(game);
      expect(canLootAll(game, locationId, 'h1', 'consumable')).toMatch(/hostile/);
      const { state } = intimidateNpc(game, locationId);
      expect(canLootAll(state, locationId, 'h1', 'consumable')).toBeNull(); // scared off (Intimidate 100)
    });

    it('stops the group leaving until they are scared off', () => {
      const { game, locationId } = guarded();
      expect(canLeave(game, locationId)).toMatch(/hostile.*scare them off or attack/);
      expect(leaveLocation(game, locationId)).toBe(game);
      expect(canLeave(intimidateNpc(game, locationId).state, locationId)).toBeNull();
    });

    it('allows looting once they are scared off, but not other survivors', () => {
      const { game, locationId } = guarded();
      const { state, quietly } = intimidateNpc(game, locationId);
      expect(quietly).toBe(true); // Intimidate 100
      expect(canLoot(state, locationId, 0, 'h1', 1)).toBeNull();
      for (const attitude of ['friendly', 'neutral'] as const) {
        const other = arrived(attitude);
        expect(lootBlock(other.game, other.locationId)).toBeNull();
      }
    });
  });

  describe('scaring off a hostile survivor', () => {
    /** A hostile NPC at a `zombies` location, and turn-stream positions for each outcome. */
    const scare = (zombies: ZombieTierId) => {
      const { game, locationId } = arrived('hostile', 'NPC', undefined, zombies, 10);
      const games = Array.from({ length: 30 }, (_, i) => ({ ...game, rng: i + 1 }));
      const results = games.map((g) => intimidateNpc(g, locationId));
      const quiet = results.find((r) => r.quietly);
      const loud = results.find((r) => !r.quietly);
      if (!quiet || !loud) throw new Error('need both outcomes');
      return { locationId, quiet: quiet.state, loud: loud.state };
    };
    const visitAt = (g: GameState, id: string) => g.missions.find((m) => m.locationId === id);

    it('the chance is the best Intimidate in the group, plus its average Luck', () => {
      const { game } = arrived('hostile');
      const [a, b] = game.humans;
      if (!a || !b) throw new Error('no humans');
      const party = [withSkill(a, 'intimidate', 4), withSkill(b, 'intimidate', 11)];
      expect(intimidateChance(party).result).toBe(12); // 11 + Luck 1
    });

    it('counts the 1st Amendment’s +40 Intimidate, but not Charm', () => {
      const { game } = arrived('hostile');
      const [a, b] = game.humans;
      if (!a || !b) throw new Error('no humans');
      const armed = {
        ...withSkill(a, 'intimidate', 4),
        inventory: [
          { item: 'firstAmendment' as const, quantity: 1, durability: 90, equipped: true as const },
        ],
      };
      expect(intimidateChance([armed, withSkill(b, 'intimidate', 11)]).result).toBe(
        Math.min(100, 4 + 40 + 1),
      ); // the armed one's 44 beats 11, plus Luck 1
      expect(persuadeChance([withCharm(armed, 5)]).result).toBe(6);
    });

    it('on a success they leave and nothing else happens', () => {
      const { locationId, quiet } = scare('few');
      const location = quiet.locations.find((l) => l.id === locationId);
      expect(location?.hidden.npc).toBeNull();
      expect(location?.hidden.zombies).toBe('few');
      expect(visitAt(quiet, locationId)?.encounter).toBeUndefined();
    });

    it('on a failure they attack: a fight with threat set by their fight score, and they stay', () => {
      const { locationId, loud } = scare('few');
      const location = loud.locations.find((l) => l.id === locationId);
      const npc = location?.hidden.npc;
      expect(npc).not.toBeNull();
      expect(location?.hidden.zombies).toBe('few'); // no extra zombies, no horde
      const encounter = visitAt(loud, locationId)?.encounter;
      expect(encounter?.hostile).toBe(true);
      const score = npc ? fightScore(npc.human, loud.turnsElapsed).result : 0;
      expect(encounter?.threat).toBe(
        Math.max(1, Math.round(score * NPC_RULES.hostileThreatMultiplier)),
      );
      expect(lootBlock(loud, locationId)).toMatch(/attacking/);
    });

    it('is harder the higher the hostile’s level (level 1 unchanged)', () => {
      const { game } = arrived('hostile');
      const [a] = game.humans;
      if (!a) throw new Error('no humans');
      const party = [withSkill(a, 'intimidate', 59)]; // plus Luck 1 = 60
      const at = (level: number) =>
        intimidateChance(party, { stats: { ...a.stats, level } }).result;
      expect(intimidateChance(party).result).toBe(60);
      expect(at(1)).toBe(60);
      expect(at(2)).toBe(48); // 60 / 1.25
      expect(at(5)).toBe(30); // 60 / 2
      expect(at(9)).toBe(20); // 60 / 3
    });

    it('beating the hostile makes them drop everything, leaves the zombies alone, and ends the fight', () => {
      const { locationId, loud } = scare('few');
      const visit = visitAt(loud, locationId);
      const npc = loud.locations.find((l) => l.id === locationId)?.hidden.npc;
      if (!visit?.encounter || !npc) throw new Error('need a fight');
      const weak: GameState = {
        ...loud,
        missions: loud.missions.map((m) =>
          m.id === visit.id ? { ...m, encounter: { threat: 1, hostile: true } } : m,
        ),
      };
      const after = resolveTurn(weak);
      const location = after.locations.find((l) => l.id === locationId);
      expect(visitAt(after, locationId)?.encounter).toBeUndefined();
      expect(location?.hidden.npc).toBeNull();
      expect(location?.hidden.zombies).toBe('few');
      for (const stack of npc.human.inventory) {
        expect(location?.hidden.items.some((s) => s.item === stack.item)).toBe(true);
      }
      expect(location?.hidden.items.every((s) => s.equipped === undefined)).toBe(true);
      expect(after.log.some((l) => /dropped everything/.test(l.message))).toBe(true);
      expect(canLoot(after, locationId, 0, 'h1', 1)).toBeNull();
    });

    it('a fight not yet won keeps the hostile there, hurts the group, and never infects', () => {
      const { locationId, loud } = scare('few');
      const visit = visitAt(loud, locationId);
      if (!visit?.encounter) throw new Error('need a fight');
      const strong: GameState = {
        ...loud,
        missions: loud.missions.map((m) =>
          m.id === visit.id ? { ...m, encounter: { threat: 100000, hostile: true } } : m,
        ),
      };
      const after = resolveTurn(strong);
      expect(visitAt(after, locationId)?.encounter?.hostile).toBe(true);
      expect(visitAt(after, locationId)?.encounter?.threat).toBeLessThan(100000);
      expect(after.locations.find((l) => l.id === locationId)?.hidden.npc).not.toBeNull();
      expect(after.humans.every((h) => h.infection === null)).toBe(true);
    });

    it('attacking on purpose starts the fight at once, for +1 stress and +1 trauma each', () => {
      const { game, locationId } = arrived('hostile', 'NPC', undefined, 'few', 100);
      const before = new Map(game.humans.map((h) => [h.id, h.stats]));
      const next = attackNpc(game, locationId);
      const location = next.locations.find((l) => l.id === locationId);
      expect(location?.hidden.npc).not.toBeNull(); // they stay, to be fought
      expect(location?.hidden.zombies).toBe('few');
      expect(visitAt(next, locationId)?.encounter?.hostile).toBe(true);
      const party = visitAt(next, locationId)?.humanIds ?? [];
      expect(party).toEqual(['h1', 'h2']);
      for (const h of next.humans) {
        const was = before.get(h.id);
        const inGroup = party.includes(h.id);
        expect(h.stats.stress).toBe((was?.stress ?? 0) + (inGroup ? 1 : 0));
        expect(h.stats.trauma).toBe((was?.trauma ?? 0) + (inGroup ? 1 : 0));
      }
      expect(next.log.at(-1)?.message).toMatch(/attacked/);
      // Not allowed twice, nor against anyone but a hostile survivor.
      expect(attackNpc(next, locationId)).toBe(next);
      const friendly = arrived('friendly');
      expect(attackNpc(friendly.game, friendly.locationId)).toBe(friendly.game);
    });

    it('only works on a hostile survivor, once', () => {
      const friendly = arrived('friendly');
      expect(intimidateNpc(friendly.game, friendly.locationId).state).toBe(friendly.game);
      const { locationId, quiet } = scare('few');
      expect(intimidateNpc(quiet, locationId).state).toBe(quiet);
    });
  });

  it('refuses hostile survivors, the wrong attitude, a full base and an alerted horde', () => {
    const hostile = arrived('hostile');
    expect(canRecruitNpc(hostile.game, hostile.locationId, 'friendly')).not.toBeNull();
    expect(canRecruitNpc(hostile.game, hostile.locationId, 'neutral')).not.toBeNull();

    const { game, locationId } = arrived('friendly');
    expect(canRecruitNpc(game, locationId, 'neutral')).not.toBeNull();
    const full = { ...game, base: { ...game.base, survivorSlots: game.humans.length } };
    expect(canRecruitNpc(full, locationId, 'friendly')).toMatch(/no room/);
    const alerted = {
      ...game,
      missions: game.missions.map((m) => ({ ...m, encounter: { threat: 10 } })),
    };
    expect(canRecruitNpc(alerted, locationId, 'friendly')).toMatch(/horde/);
  });
});

// Every skill exists, so withCharm's attribute lookup is sound.
it('charm is a skill', () => expect(SKILL_IDS).toContain('charm'));

describe('joining builds bonds', () => {
  const { persuadeRelationshipBonus: best, partyRelationshipBonus: party } = NPC_RULES;
  const max = RELATIONSHIP_RULES.starting.max;
  const rel = (g: GameState, from: string, to: string) =>
    g.humans.find((h) => h.id === from)?.info.relationships[to] ?? -1;

  const persuaded = (charms: [number, number]) => {
    const base = arrived('neutral', 'BOND', 80);
    const game: GameState = {
      ...base.game,
      humans: base.game.humans.map((h) =>
        h.id === 'h1' ? withCharm(h, charms[0]) : h.id === 'h2' ? withCharm(h, charms[1]) : h,
      ),
    };
    for (let i = 1; i <= 200; i++) {
      const result = persuadeNpc({ ...game, rng: i }, base.locationId);
      if (result.joined) return { after: result.state, npcId: base.npcId };
    }
    throw new Error('never persuaded');
  };

  it('persuading: +20 both ways with the best talker, +5 both ways with the rest of the group', () => {
    const { after, npcId } = persuaded([30, 80]); // h2 is the best talker
    const { min } = RELATIONSHIP_RULES.starting;
    for (const [a, b] of [
      ['h2', npcId],
      [npcId, 'h2'],
    ] as const) {
      expect(rel(after, a, b)).toBeGreaterThanOrEqual(min + best);
      expect(rel(after, a, b)).toBeLessThanOrEqual(max + best);
    }
    for (const [a, b] of [
      ['h1', npcId],
      [npcId, 'h1'],
    ] as const) {
      expect(rel(after, a, b)).toBeGreaterThanOrEqual(min + party);
      expect(rel(after, a, b)).toBeLessThanOrEqual(max + party);
    }
  });

  it('the best talker is the first on a tie', () => {
    const { after, npcId } = persuaded([60, 60]);
    expect(rel(after, 'h1', npcId)).toBeGreaterThanOrEqual(best);
    expect(rel(after, 'h2', npcId)).toBeLessThanOrEqual(max + party);
  });

  it('a friendly survivor accepting: +5 both ways with everyone in the group', () => {
    const { game, locationId, npcId } = arrived('friendly');
    const next = acceptNpc(game, locationId);
    for (const id of ['h1', 'h2']) {
      for (const [a, b] of [
        [id, npcId],
        [npcId, id],
      ] as const) {
        expect(rel(next, a, b)).toBeGreaterThanOrEqual(party);
        expect(rel(next, a, b)).toBeLessThanOrEqual(max + party);
      }
    }
    // Survivors who stayed home aren't in the group: only their starting values.
    expect(rel(next, 'h3', npcId)).toBeLessThanOrEqual(max);
  });
});
