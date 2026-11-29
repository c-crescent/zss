import {
  ATTRIBUTES,
  COMBAT_RULES,
  ITEMS,
  SKILLS,
  WEAPON_TYPES,
  ZOMBIE_TIERS,
  itemDef,
  type ZombieTierId,
} from '@/content';
import { relationshipTier, skillValue, type Human, type Worked } from '../humans';

/**
 * The formulas behind looting, hordes, fighting and fleeing. Each returns a
 * Worked value (formula in words, the same with real numbers, and the
 * result) so the UI can explain every number to the player.
 */

type Fighter = Pick<Human, 'attributes' | 'trainedSkills' | 'inventory'>;
/** A member of a visiting group: a fighter whose relationships count too. */
type Member = Fighter & Pick<Human, 'id' | 'info'>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const average = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
const clampPercent = (n: number) => Math.min(100, Math.max(0, n));

/**
 * Teamwork: how well the group works together. For every pair in the group,
 * each one's relationship towards the other adds its tier's `teamwork`
 * (Distant 0, Acquaintance 1, Friend 2, Close Friend 3, Partners 4).
 * Relationships are one-way, so a pair counts in both directions.
 */
export function teamwork(party: readonly Member[]): Worked {
  const parts: number[] = [];
  for (const a of party) {
    for (const b of party) {
      if (a.id === b.id) continue;
      const bonus = relationshipTier(a.info.relationships[b.id] ?? 0).teamwork;
      if (bonus > 0) parts.push(bonus);
    }
  }
  return {
    formula: 'each relationship in the group: +1 per tier above Distant',
    working: parts.length ? parts.join(' + ') : '0',
    result: parts.reduce((x, y) => x + y, 0),
  };
}

/**
 * Luck for the group's checks at a location (alerting the horde, fleeing):
 * the average Luck of everyone there. (Dodging uses each survivor's own
 * Luck instead; see dodgeTarget.)
 */
export function groupLuck(party: readonly Pick<Human, 'attributes'>[]): Worked {
  const values = party.map((h) => h.attributes[COMBAT_RULES.luckAttribute]);
  return {
    formula: `average ${ATTRIBUTES[COMBAT_RULES.luckAttribute].name} of everyone there`,
    working: values.length > 1 ? `(${values.join(' + ')}) ÷ ${values.length}` : `${values[0] ?? 0}`,
    result: round1(average(values)),
  };
}

/**
 * Chance (%) that taking one item from a location alerts its horde:
 * 100% minus the zombie tier's stealth chance, reduced by the group's
 * average Stealth and by its teamwork (in percentage points), within 0–100%.
 */
export function alertChance(zombies: ZombieTierId, party: readonly Member[]): Worked {
  const base = round1((1 - ZOMBIE_TIERS[zombies].stealthChance) * 100);
  const stealth = round1(average(party.map((h) => skillValue(h, 'stealth'))));
  const team = teamwork(party).result;
  const luck = groupLuck(party).result;
  return {
    formula: `(100% − ${ZOMBIE_TIERS[zombies].name} stealth chance) − average ${SKILLS.stealth.name} − teamwork − luck`,
    working: `${base} − ${stealth} − ${team} − ${luck}`,
    result: round1(clampPercent(base - stealth - team - luck)),
    unit: '%',
  };
}

/** A horde's starting threat: its zombie tier × COMBAT_RULES.threatPerTier. */
export function hordeThreat(zombies: ZombieTierId): Worked {
  const { tier, name } = ZOMBIE_TIERS[zombies];
  return {
    formula: `${COMBAT_RULES.threatPerTier} × tier`,
    working: `${COMBAT_RULES.threatPerTier} × ${tier} (${name})`,
    result: COMBAT_RULES.threatPerTier * tier,
  };
}

/**
 * A survivor's fight score: the highest of every way they could fight.
 *   - each weapon they carry: its skill + its damage (Firearms 3 + Pistol 30
 *     = 33 beats Melee Weapons 8 + Baseball Bat 12 = 20)
 *   - bare hands: Unarmed + Strength (Strength is the bonus damage)
 */
export function fightScore(human: Fighter): Worked {
  const unarmed = skillValue(human, COMBAT_RULES.unarmedSkill);
  const strength = human.attributes[COMBAT_RULES.unarmedBonusAttribute];
  let best: Worked = {
    formula: `${SKILLS[COMBAT_RULES.unarmedSkill].name} + ${ATTRIBUTES[COMBAT_RULES.unarmedBonusAttribute].name} (bare hands)`,
    working: `${unarmed} + ${strength}`,
    result: unarmed + strength,
  };
  for (const stack of human.inventory) {
    const def = itemDef(stack.item);
    if (def.category !== 'weapon') continue;
    const skill = WEAPON_TYPES[def.weaponType].skill;
    const score = skillValue(human, skill) + def.damage;
    if (score > best.result) {
      best = {
        formula: `${SKILLS[skill].name} + ${ITEMS[stack.item].name} damage`,
        working: `${skillValue(human, skill)} + ${def.damage}`,
        result: score,
      };
    }
  }
  return best;
}

/** The group's total fight score: everyone's fight score added up. */
export function partyFightScore(party: readonly Member[]): Worked {
  const scores = party.map((h) => fightScore(h).result);
  const team = teamwork(party).result;
  return {
    formula: 'sum of everyone’s fight score + teamwork',
    working: `${scores.length ? scores.join(' + ') : '0'} + ${team}`,
    result: scores.reduce((a, b) => a + b, 0) + team,
  };
}

/** One survivor's flee skills: Reflexes + Climb + Swim (+ Driving if they have a vehicle). */
function fleeTotal(human: Fighter): number {
  const hasVehicle = human.inventory.some((s) => ITEMS[s.item].category === 'vehicle');
  const skills = [
    ...COMBAT_RULES.fleeSkills,
    ...(hasVehicle ? [COMBAT_RULES.fleeVehicleSkill] : []),
  ];
  return skills.reduce((sum, skill) => sum + skillValue(human, skill), 0);
}

/**
 * The number a flee roll must beat: the group's average of each survivor's
 * Reflexes + Climb + Swim (+ Driving, only if that survivor has a vehicle).
 * The group escapes if a d100 roll comes up lower.
 */
export function fleeTarget(party: readonly Member[]): Worked {
  const totals = party.map(fleeTotal);
  const team = teamwork(party).result;
  const luck = groupLuck(party).result;
  const names = [...COMBAT_RULES.fleeSkills, COMBAT_RULES.fleeVehicleSkill].map(
    (s) => SKILLS[s].name,
  );
  const avg =
    totals.length > 1 ? `(${totals.join(' + ')}) ÷ ${totals.length}` : `${totals[0] ?? 0}`;
  return {
    formula: `average of ${names.slice(0, 3).join(' + ')} (+ ${names[3]} with a vehicle), + teamwork + luck`,
    working: `${avg} + ${team} + ${luck}`,
    result: round1(average(totals) + team + luck),
  };
}

/**
 * The number a survivor's dodge roll must come in under: their own Dodge
 * plus their own Luck (dodging is personal, unlike the group's checks).
 * Lower on a d100 and they take no damage.
 */
export function dodgeTarget(human: Pick<Human, 'attributes' | 'trainedSkills'>): Worked {
  const dodge = skillValue(human, 'dodge');
  const luck = human.attributes[COMBAT_RULES.luckAttribute];
  return {
    formula: `${SKILLS.dodge.name} + ${ATTRIBUTES[COMBAT_RULES.luckAttribute].name}`,
    working: `${dodge} + ${luck}`,
    result: dodge + luck,
  };
}

/** Chance (%) that a d100 roll comes up lower than `target` (rolls 1–100). */
export function chanceBelow(target: number): number {
  return clampPercent(Math.ceil(target) - 1);
}
