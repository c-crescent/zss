import { produce } from 'immer';
import {
  COMBAT_RULES,
  NPC_RULES,
  RELATIONSHIP_RULES,
  SKILLS,
  type NpcAttitudeId,
  type SkillId,
} from '@/content';
import { gameOverBlock } from '../gameOver';
import {
  effectiveSkill,
  ensureEquipped,
  fullName,
  maxStress,
  maxTrauma,
  startingBond,
  type Human,
  type Worked,
} from '../humans';
import { addLog } from '../log';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { fightScore, groupLuck } from './chances';
import { activeVisitAt } from './party';

/**
 * Other survivors met on a visit joining the group (instant actions).
 * A friendly one offers to join (`acceptNpc`, or `declineNpc`); a neutral one
 * can be asked once (`persuadeNpc`): a d100 below `persuadeChance()` (the
 * group's best Charm + its average Luck) and
 * they join, otherwise they refuse for good. A hostile one can be scared
 * off (`intimidateNpc`): they leave quietly on a good roll, and attack on a
 * failed one (see Encounter.hostile). Hostile ones never join.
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
export function intimidateChance(
  party: readonly Talker[],
  /** The hostile survivor, whose level makes it harder (omit for the plain chance). */
  hostile?: Pick<Human, 'stats'>,
): Worked {
  const base = bestSkillChance(party, NPC_RULES.intimidateSkill);
  const level = hostile?.stats.level ?? 1;
  if (level <= 1) return base;
  const divisor = 1 + NPC_RULES.intimidateLevelPenalty * (level - 1);
  return {
    formula: `${base.formula}, ÷ (1 + ${NPC_RULES.intimidateLevelPenalty} × (their level − 1))`,
    working: `(${base.working} = ${base.result}) ÷ (1 + ${NPC_RULES.intimidateLevelPenalty} × ${level - 1})`,
    result: Math.min(100, Math.floor(base.result / divisor)),
    unit: '%',
  };
}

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
  if (visit.mission.encounter)
    return visit.mission.encounter.hostile
      ? `${npc.human.info.firstName} is attacking: fight them off or flee first.`
      : 'The horde is alerted: fight it off or flee first.';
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

/** Makes the visit a fight with the hostile survivor: their fight score times NPC_RULES.hostileThreatMultiplier is the threat. */
function startHostileFight(
  mission: { encounter?: { threat: number; hostile?: boolean } },
  hostile: Human,
  turn: number,
): void {
  const score = fightScore(hostile, turn).result;
  mission.encounter = {
    threat: Math.max(1, Math.round(score * NPC_RULES.hostileThreatMultiplier)),
    hostile: true,
  };
}

export interface IntimidateResult {
  state: GameState;
  /** True if they left quietly; false if they attacked and the group must fight them off. */
  quietly: boolean;
}

/**
 * Scares off a hostile survivor: d100 against intimidateChance() (lower the
 * higher their level). On success they leave quietly. On a failed roll they
 * attack instead: the visit's encounter becomes their fight (`hostile`),
 * with a threat of their fight score times NPC_RULES.hostileThreatMultiplier,
 * and they stay until beaten (see resolveEncounters, which makes them drop
 * their loot) or the group flees.
 */
export function intimidateNpc(state: GameState, locationId: string): IntimidateResult {
  const visit = activeVisitAt(state, locationId);
  if (!visit || canRecruitNpc(state, locationId, 'hostile')) return { state, quietly: false };
  const hostile = visit.location.hidden.npc?.human;

  const chance = intimidateChance(visit.party, hostile).result;
  const rng = createRng(state.rng);
  const quietly = rng.int(1, COMBAT_RULES.dieSides) <= chance;

  const next = produce(state, (draft) => {
    draft.rng = rng.state();
    const location = draft.locations.find((l) => l.id === locationId);
    const mission = draft.missions.find((m) => m.id === visit.mission.id);
    const npc = location?.hidden.npc;
    if (!location || !mission || !npc) return;
    const name = fullName(npc.human);
    if (quietly) {
      location.hidden.npc = null;
      addLog(draft, {
        turn: draft.turnsElapsed,
        tone: 'success',
        locationId,
        message: `${name} backed off and left ${location.name}.`,
      });
      return;
    }
    // The scare failed: they attack.
    startHostileFight(mission, npc.human, draft.turnsElapsed);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'danger',
      locationId,
      message: `${name} wasn’t scared off at ${location.name}: they attack!`,
    });
  });
  return { state: next, quietly };
}

/**
 * Attacks a hostile survivor on purpose, instead of trying to scare them off:
 * the fight starts at once (as after a failed scare), and everyone in the
 * visiting group pays NPC_RULES.attackStress stress and attackTrauma trauma
 * (up to their maximums). Instant; unchanged if not allowed (the same
 * conditions as scaring them off).
 */
export function attackNpc(state: GameState, locationId: string): GameState {
  const visit = activeVisitAt(state, locationId);
  if (!visit || canRecruitNpc(state, locationId, 'hostile')) return state;
  return produce(state, (draft) => {
    const location = draft.locations.find((l) => l.id === locationId);
    const mission = draft.missions.find((m) => m.id === visit.mission.id);
    const npc = location?.hidden.npc;
    if (!location || !mission || !npc) return;
    for (const member of draft.humans.filter((h) => mission.humanIds.includes(h.id))) {
      member.stats.stress = Math.min(
        maxStress(member),
        member.stats.stress + NPC_RULES.attackStress,
      );
      member.stats.trauma = Math.min(
        maxTrauma(member),
        member.stats.trauma + NPC_RULES.attackTrauma,
      );
    }
    startHostileFight(mission, npc.human, draft.turnsElapsed);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'danger',
      locationId,
      message: `The group attacked ${fullName(npc.human)} at ${location.name} (+${NPC_RULES.attackStress} stress, +${NPC_RULES.attackTrauma} trauma each).`,
    });
  });
}
