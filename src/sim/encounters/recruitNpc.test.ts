import { SKILL_IDS, SKILLS, type NpcAttitudeId, type SkillId, type ZombieTierId } from '@/content';
import { generateHuman, type Human } from '../humans';
import type { Location, Npc } from '../locations';
import { newGame } from '../newGame';
import { createRng } from '../rng';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { leaveLocation } from './loot';
import { activeVisitAt } from './party';
import {
  acceptNpc,
  canRecruitNpc,
  declineNpc,
  intimidateChance,
  intimidateNpc,
  nextZombieTier,
  persuadeChance,
  persuadeNpc,
} from './recruitNpc';

/** `h` with `skill` at `value` (or as close as its attribute allows). */
function withSkill(h: Human, skill: SkillId, value: number): Human {
  const base = h.attributes[SKILLS[skill].attribute];
  return { ...h, trainedSkills: { ...h.trainedSkills, [skill]: Math.max(0, value - base) } };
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

  it('the chance to persuade is the best Charm in the group × 3', () => {
    const { game } = arrived('neutral');
    const [a, b] = game.humans;
    if (!a || !b) throw new Error('no humans');
    expect(persuadeChance([withCharm(a, 5), withCharm(b, 12)]).result).toBe(36);
    expect(persuadeChance([withCharm(a, 30)]).result).toBe(90);
  });

  it('a neutral survivor joins on a good roll, and refuses for good on a bad one', () => {
    // Best Charm (30) gives 90%: find a turn-stream position whose roll succeeds.
    const sure = arrived('neutral', 'NPC', 30);
    expect(persuadeChance(activeVisitAt(sure.game, sure.locationId)?.party ?? []).result).toBe(90);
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

    it('the chance is the best Intimidate in the group × 3', () => {
      const { game } = arrived('hostile');
      const [a, b] = game.humans;
      if (!a || !b) throw new Error('no humans');
      const party = [withSkill(a, 'intimidate', 4), withSkill(b, 'intimidate', 11)];
      expect(intimidateChance(party).result).toBe(33);
    });

    it('on a success they leave and nothing else happens', () => {
      const { locationId, quiet } = scare('few');
      const location = quiet.locations.find((l) => l.id === locationId);
      expect(location?.hidden.npc).toBeNull();
      expect(location?.hidden.zombies).toBe('few');
      expect(visitAt(quiet, locationId)?.encounter).toBeUndefined();
    });

    it('on a failure they still leave, the zombie tier goes up one and the horde is alerted', () => {
      const { locationId, loud } = scare('few');
      const location = loud.locations.find((l) => l.id === locationId);
      expect(location?.hidden.npc).toBeNull();
      expect(location?.hidden.zombies).toBe('moderate');
      expect(visitAt(loud, locationId)?.encounter?.threat).toBe(100); // 50 × tier 2
    });

    it('brings zombies even to a location that had none', () => {
      const { locationId, loud } = scare('none');
      expect(loud.locations.find((l) => l.id === locationId)?.hidden.zombies).toBe('few');
      expect(visitAt(loud, locationId)?.encounter?.threat).toBe(50);
    });

    it('raises tiers one step at a time, stopping at the top', () => {
      expect(nextZombieTier('none')).toBe('few');
      expect(nextZombieTier('excessive')).toBe('overwhelming');
      expect(nextZombieTier('overwhelming')).toBe('overwhelming');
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
