import { produce } from 'immer';
import {
  COMBAT_RULES,
  NPC_RULES,
  RELATIONSHIP_RULES,
  SKILLS,
  type NpcAttitudeId,
  type SkillId,
  ZOMBIE_TIER_IDS,
  ZOMBIE_TIERS,
  type ZombieTierId,
} from '@/content';
import { gameOverBlock } from '../gameOver';
import {
  effectiveSkill,
  ensureEquipped,
  fullName,
  startingBond,
  type Human,
  type Worked,
} from '../humans';
import { addLog } from '../log';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { groupLuck, hordeThreat } from './chances';
import { activeVisitAt } from './party';

/**
 * Other survivors met on a visit joining the group (instant actions).
 * A friendly one offers to join (`acceptNpc`, or `declineNpc`); a neutral one
 * can be asked once (`persuadeNpc`): a d100 below `persuadeChance()` (the
 * group's best Charm + its average Luck) and
 * they join, otherwise they refuse for good. A hostile one can be scared
 * off (`intimidateNpc`): they leave either way, but a failed roll raises
 * the zombie tier by one and alerts the horde. Hostile ones never join.
 * A new member joins the visiting group, travels home with it, and keeps
 * their own id and inventory. Joining raises relationships both ways between
 * the recruit and everyone in the visiting group (NPC_RULES.partyRelationshipBonus),
 * more with the group member whose Charm won a neutral one over
 * (persuadeRelationshipBonus). Rolls use the turn stream (GameState.rng).
 */

type Talker = Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory'>;

/**
 * The group's best `skill` plus its luck (the average Luck of everyone
 * there, like the group's other checks), as a chance (%) up to 100.
 */
function bestSkillChance(party: readonly Talker[], skill: SkillId): Worked {
  const values = party.map((h) => effectiveSkill(h, skill));
  const best = Math.max(0, ...values);
  const luck = party.length > 0 ? groupLuck(party).result : 0;
  return {
    formula: `best ${SKILLS[skill].name} in the group + luck`,
    working: `${values.length > 1 ? `best of ${values.join(', ')}` : `${best}`} + ${luck}`,
    result: Math.min(100, best + luck),
    unit: '%',
  };
}

/** Whose `skill` counts for the group: the best one's owner (the first of them on a tie). */
function bestTalker<T extends Talker & { id: string }>(
  party: readonly T[],
  skill: SkillId,
): T | undefined {
  return party.reduce<T | undefined>(
    (best, h) => (!best || effectiveSkill(h, skill) > effectiveSkill(best, skill) ? h : best),
    undefined,
  );
}

/** Chance (%) that a neutral survivor agrees to join: the group's best Charm + luck. */
export const persuadeChance = (party: readonly Talker[]): Worked =>
  bestSkillChance(party, NPC_RULES.persuadeSkill);

/** Chance (%) that a hostile survivor is scared off quietly: the group's best Intimidate + luck. */
export const intimidateChance = (party: readonly Talker[]): Worked =>
  bestSkillChance(party, NPC_RULES.intimidateSkill);

/**
 * Why the group can't recruit the survivor at this location right now
 * (`friendly` for accepting an offer, `neutral` for persuading), or null.
 */
export function canRecruitNpc(
  state: GameState,
  locationId: string,
  attitude: NpcAttitudeId,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const visit = activeVisitAt(state, locationId);
  if (!visit) return 'Nobody is at this location.';
  const npc = visit.location.hidden.npc;
  if (!npc || npc.attitude !== attitude) return `There is no ${attitude} survivor here.`;
  if (npc.declined) return `${npc.human.info.firstName} won’t join the group.`;
  if (visit.mission.encounter) return 'The horde is alerted: fight it off or flee first.';
  const slots = state.base.survivorSlots;
  if (state.humans.length >= slots) return `The base has no room: ${slots}/${slots} survivors.`;
  return null;
}

/** Moves the location's survivor into the visiting group (call only when allowed). */
function join(
  draft: GameState,
  locationId: string,
  missionId: string,
  /** The group member who won them over (neutral recruits): they bond both ways. */
  persuaderId?: string,
): void {
  const location = draft.locations.find((l) => l.id === locationId);
  const npc = location?.hidden.npc;
  const mission = draft.missions.find((m) => m.id === missionId);
  if (!location || !npc || !mission) return;

  // Relationships both ways with everyone, each direction from its own stream.
  const { min, max } = RELATIONSHIP_RULES.starting;
  const roll = (from: string, to: string) =>
    createRng(deriveSeed(draft.seed, `${STREAMS.relationships}/${from}/${to}`)).int(min, max);
  const recruit = npc.human;
  recruit.info.relationships = {};
  for (const other of draft.humans) {
    recruit.info.relationships[other.id] = startingBond(roll(recruit.id, other.id), other);
    other.info.relationships[recruit.id] = startingBond(roll(other.id, recruit.id), recruit);
  }

  // Joining builds bonds both ways: a little with everyone in the visiting
  // group, more with whoever's Charm won them over.
  const raise = (from: Human, to: Human, bonus: number) => {
    const points = from.info.relationships[to.id] ?? 0;
    from.info.relationships[to.id] = Math.min(RELATIONSHIP_RULES.max, points + bonus);
  };
  for (const member of draft.humans.filter((h) => mission.humanIds.includes(h.id))) {
    const bonus =
      member.id === persuaderId
        ? NPC_RULES.persuadeRelationshipBonus
        : NPC_RULES.partyRelationshipBonus;
    raise(recruit, member, bonus);
    raise(member, recruit, bonus);
  }

  // Carrying several weapons? They pick up the first in weapon order.
  recruit.inventory = ensureEquipped(recruit.inventory);
  recruit.joinedAtTurn = draft.turnsElapsed;
  draft.humans.push(recruit);
  mission.humanIds.push(recruit.id);
  location.hidden.npc = null;
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    locationId,
    message: `${fullName(recruit)} joined the group at ${location.name}.`,
  });
}

/** A friendly survivor's offer is accepted: they join the group. */
export function acceptNpc(state: GameState, locationId: string): GameState {
  const visit = activeVisitAt(state, locationId);
  if (!visit || canRecruitNpc(state, locationId, 'friendly')) return state;
  return produce(state, (draft) => join(draft, locationId, visit.mission.id));
}

/** A friendly survivor's offer is turned down; they won't offer again. */
export function declineNpc(state: GameState, locationId: string): GameState {
  if (canRecruitNpc(state, locationId, 'friendly')) return state;
  return produce(state, (draft) => {
    const npc = draft.locations.find((l) => l.id === locationId)?.hidden.npc;
    if (npc) npc.declined = true;
  });
}

export interface PersuadeResult {
  state: GameState;
  /** True if they agreed and joined. */
  joined: boolean;
}

/** Asks a neutral survivor to join: one try, d100 against persuadeChance(). */
export function persuadeNpc(state: GameState, locationId: string): PersuadeResult {
  if (canRecruitNpc(state, locationId, 'neutral')) return { state, joined: false };
  const visit = activeVisitAt(state, locationId);
  if (!visit) return { state, joined: false };

  const chance = persuadeChance(visit.party).result;
  const rng = createRng(state.rng);
  const joined = rng.int(1, COMBAT_RULES.dieSides) <= chance;

  const next = produce(state, (draft) => {
    draft.rng = rng.state();
    if (joined) {
      join(
        draft,
        locationId,
        visit.mission.id,
        bestTalker(visit.party, NPC_RULES.persuadeSkill)?.id,
      );
      return;
    }
    const location = draft.locations.find((l) => l.id === locationId);
    const npc = location?.hidden.npc;
    if (!location || !npc) return;
    npc.declined = true;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      locationId,
      message: `${fullName(npc.human)} turned down the offer to join.`,
    });
  });
  return { state: next, joined };
}

export interface IntimidateResult {
  state: GameState;
  /** True if they left quietly; false if more zombies came and the horde was alerted. */
  quietly: boolean;
}

/** The zombie tier one above `zombies` (the highest stays as it is). */
export function nextZombieTier(zombies: ZombieTierId): ZombieTierId {
  const tier = ZOMBIE_TIERS[zombies].tier + 1;
  return ZOMBIE_TIER_IDS.find((id) => ZOMBIE_TIERS[id].tier === tier) ?? zombies;
}

/**
 * Scares off a hostile survivor: d100 against intimidateChance(). They leave
 * either way; on a failed roll the commotion raises the location's zombie
 * tier by one and alerts the horde.
 */
export function intimidateNpc(state: GameState, locationId: string): IntimidateResult {
  const visit = activeVisitAt(state, locationId);
  if (!visit || canRecruitNpc(state, locationId, 'hostile')) return { state, quietly: false };

  const chance = intimidateChance(visit.party).result;
  const rng = createRng(state.rng);
  const quietly = rng.int(1, COMBAT_RULES.dieSides) <= chance;

  const next = produce(state, (draft) => {
    draft.rng = rng.state();
    const location = draft.locations.find((l) => l.id === locationId);
    const mission = draft.missions.find((m) => m.id === visit.mission.id);
    const npc = location?.hidden.npc;
    if (!location || !mission || !npc) return;
    location.hidden.npc = null;
    const name = fullName(npc.human);
    if (quietly) {
      addLog(draft, {
        turn: draft.turnsElapsed,
        tone: 'success',
        locationId,
        message: `${name} backed off and left ${location.name}.`,
      });
      return;
    }
    // The commotion draws more zombies (one tier up) and alerts them.
    location.hidden.zombies = nextZombieTier(location.hidden.zombies);
    mission.encounter = { threat: hordeThreat(location.hidden.zombies).result };
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'danger',
      locationId,
      message: `${name} left ${location.name} shouting. More zombies came to the noise: the horde is coming!`,
    });
  });
  return { state: next, quietly };
}
