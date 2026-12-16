import {
  ATTRIBUTES,
  COMBAT_RULES,
  HORDE_TRAIT_RULES,
  INFECTION_RULES,
  ITEMS,
  SKILLS,
  WEAPON_TYPES,
  ZOMBIE_TIERS,
  itemDef,
  type ZombieTierId,
} from '@/content';
import { infectionStage } from '../infection';
import { alertCover, fleeHelp } from '../weather';
import { hasTrait, type Foe } from './horde';
import { getClock, isDaytime } from '../time';
import {
  damageAt,
  damageContext,
  damageFactors,
  effectiveLuck,
  effectiveSkill,
  equippedWeapon,
  relationshipTier,
  skillValue,
  traitMod,
  type Human,
  type Worked,
} from '../humans';

/**
 * The formulas behind looting, hordes, fighting and fleeing. Each returns a
 * Worked value (formula in words, the same with real numbers, and the
 * result) so the UI can explain every number to the player.
 */

type Fighter = Pick<
  Human,
  'attributes' | 'trainedSkills' | 'traits' | 'inventory' | 'info' | 'stats' | 'infection'
>;
/** A member of a visiting group: a fighter whose relationships count too. */
type Member = Fighter & Pick<Human, 'id' | 'info'>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const average = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
const clampPercent = (n: number) => Math.min(100, Math.max(0, n));

/** Whether `turn` (GameState.turnsElapsed) is a night turn: the night modifiers apply (COMBAT_RULES.night). */
export const isNight = (turn: number): boolean => getClock(turn).slot === 'night';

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
      // Natural Leader adds to every relationship with them, even a distant one.
      const bonus =
        relationshipTier(a.info.relationships[b.id] ?? 0).teamwork +
        traitMod(a, 'teamworkFlat') +
        traitMod(b, 'teamworkFlat');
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
export function groupLuck(
  party: readonly Pick<Human, 'attributes' | 'inventory' | 'traits'>[],
): Worked {
  const values = party.map(effectiveLuck);
  return {
    formula: `average ${ATTRIBUTES[COMBAT_RULES.luckAttribute].name} of everyone there`,
    working: values.length > 1 ? `(${values.join(' + ')}) ÷ ${values.length}` : `${values[0] ?? 0}`,
    result: round1(average(values)),
  };
}

/**
 * Chance (%) that taking one item from a location alerts its horde:
 * 100% minus the zombie tier's stealth chance, reduced by the group's
 * average Stealth (with any equipped weapon's bonus, effectiveSkill) and
 * by its teamwork (in percentage points), within 0–100%.
 * At night it is lower still, by COMBAT_RULES.night.stealthBonus points.
 * It never falls below the tier's `minAlertChance`, so a big horde can't be
 * walked past by a stealthy group alone.
 */
export function alertChance(
  zombies: ZombieTierId,
  party: readonly Member[],
  turn: number,
  foe?: Foe,
): Worked {
  const base = round1((1 - ZOMBIE_TIERS[zombies].stealthChance) * 100);
  const stealth = round1(average(party.map((h) => effectiveSkill(h, 'stealth'))));
  const team = teamwork(party).result;
  const luck = groupLuck(party).result;
  // Night stalkers turn the dark against the group: the bonus becomes a penalty.
  const dark = COMBAT_RULES.night.stealthBonus;
  const night = isNight(turn) ? (hasTrait(foe, 'nightStalkers') ? -dark : dark) : 0;
  let least: number = ZOMBIE_TIERS[zombies].minAlertChance;
  // Lurkers are never walked past: a floor that only sharp Awareness lowers.
  if (hasTrait(foe, 'lurkers')) {
    const l = HORDE_TRAIT_RULES.lurkers;
    const awareness = average(party.map((h) => effectiveSkill(h, 'awareness')));
    least = Math.max(least, l.minFloor, l.floor - Math.floor(awareness / l.awarenessPerPoint));
  }
  // Rain, storm and fog cover the group's noise.
  const cover = alertCover(foe?.weather);
  const reduced = round1(clampPercent(base - stealth - team - luck - night - cover));
  const darkText =
    (night > 0 ? ` − ${night}` : night < 0 ? ` + ${-night}` : '') +
    (cover > 0 ? ` − ${cover}` : '');
  return {
    formula: `max(${least}% minimum, (100% − ${ZOMBIE_TIERS[zombies].name} stealth chance) − average ${SKILLS.stealth.name} − teamwork − luck${night > 0 ? ' − dark' : night < 0 ? ' + dark (night stalkers)' : ''}${cover > 0 ? ' − weather' : ''})`,
    working: `max(${least}, ${base} − ${stealth} − ${team} − ${luck}${darkText})`,
    result: Math.max(least, reduced),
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
 * A survivor's fight score: with their equipped weapon (see
 * humans/weapons.ts), its damage + their skill with it (Pistol 30 +
 * Firearms 3 = 33); with no weapon equipped, bare hands: Unarmed + Strength
 * (Strength is the bonus damage). A weapon with `dayDamageMultiplier` hits
 * that much harder by day (damageAt). At night it is reduced by 10%
 * (COMBAT_RULES.night.fightMultiplier), rounded.
 */
export function fightScore(human: Fighter, turn: number, foe?: Foe): Worked {
  const base = baseFightScore(human, turn);
  const dark =
    isNight(turn) && traitMod(human, 'noNightFightPenalty') === 0 ? nightAdjusted(base) : base;
  return foeAdjusted(human, turn, foe, sickAdjusted(human, turn, traitAdjusted(human, turn, dark)));
}

/**
 * What the horde itself does to a fight score (HORDE_TRAIT_RULES): armour
 * makes bare hands useless and weak weapons half as good, night stalkers
 * add to the dark's penalty, runners wrong-foot a base's defenders, and
 * weather-bound dead hit harder in a heat wave.
 */
function foeAdjusted(human: Fighter, turn: number, foe: Foe | undefined, score: Worked): Worked {
  if (!foe || foe.traits.length === 0) return score;
  const r = HORDE_TRAIT_RULES;
  let result = score.result;
  const notes: string[] = [];
  if (hasTrait(foe, 'armoured')) {
    const weapon = equippedWeapon(human);
    const def = weapon ? itemDef(weapon.item) : null;
    if (!weapon) {
      result = 0;
      notes.push('armour: bare hands do nothing');
    } else if (def?.category === 'weapon' && def.damage < r.armoured.damageThreshold) {
      result = Math.round(result * r.armoured.weakMultiplier);
      notes.push(`armour: × ${r.armoured.weakMultiplier} for a weak weapon`);
    }
  }
  if (hasTrait(foe, 'nightStalkers') && isNight(turn)) {
    result = Math.round(result * r.nightStalkers.fightMultiplier);
    notes.push(`night stalkers: × ${r.nightStalkers.fightMultiplier}`);
  }
  if (hasTrait(foe, 'runners') && foe.base) {
    result = Math.round(result * r.runners.baseFightMultiplier);
    notes.push(`runners: × ${r.runners.baseFightMultiplier}`);
  }
  if (hasTrait(foe, 'weatherBound') && foe.weather === 'heatWave') {
    result = Math.round(result * r.weatherBound.heatFightMultiplier);
    notes.push(`heat: × ${r.weatherBound.heatFightMultiplier}`);
  }
  if (notes.length === 0) return score;
  return {
    formula: `(${score.formula}) against this horde`,
    working: `${score.working}, ${notes.join(', ')}`,
    result,
  };
}

/**
 * Traits that change a fight score in percent: Reckless, Cautious, Adrenaline
 * Junkie, Pacifist and the like (always), Early Bird and Night Owl (by day or
 * by night). Applied after the night penalty and before a fever.
 */
function traitAdjusted(human: Fighter, turn: number, score: Worked): Worked {
  const percent =
    traitMod(human, 'fightPercent') +
    (isNight(turn)
      ? traitMod(human, 'nightFight')
      : isDaytime(turn)
        ? traitMod(human, 'dayFight')
        : 0);
  if (percent === 0) return score;
  return {
    formula: `(${score.formula}) × traits`,
    working: `(${score.working}) × ${100 + percent}%`,
    result: Math.max(0, Math.round((score.result * (100 + percent)) / 100)),
  };
}

function nightAdjusted(base: Worked): Worked {
  const { fightMultiplier } = COMBAT_RULES.night;
  return {
    formula: `(${base.formula}) × ${fightMultiplier} in the dark`,
    working: `(${base.working}) × ${fightMultiplier}`,
    result: Math.round(base.result * fightMultiplier),
  };
}

/** Feverish: weaker (rounded); Critical: they can't fight at all (see INFECTION_RULES.stages). */
function sickAdjusted(human: Fighter, turn: number, score: Worked): Worked {
  const stage = infectionStage(human, turn);
  if (stage === 'critical') {
    return { formula: `(${score.formula}), but 0 when critically ill`, working: '0', result: 0 };
  }
  if (stage !== 'feverish') return score;
  // Fever-Proof: the fever takes only part of what it would (a 25% loss becomes 12.5%).
  const lost = 1 - INFECTION_RULES.stages.feverishFightMultiplier;
  const factor = 1 - (lost * (100 + traitMod(human, 'feverPenalty'))) / 100;
  return {
    formula: `(${score.formula}) × ${factor} with a fever`,
    working: `(${score.working}) × ${factor}`,
    result: Math.round(score.result * factor),
  };
}

function baseFightScore(human: Fighter, turn: number): Worked {
  const weapon = equippedWeapon(human);
  const def = weapon ? itemDef(weapon.item) : null;
  if (weapon && def?.category === 'weapon') {
    const skill = WEAPON_TYPES[def.weaponType].skill;
    const f = damageFactors(def, damageContext(human, turn));
    const damage = damageAt(def, damageContext(human, turn));
    // A weapon stronger by day (Galatine), with its wielder's trauma
    // (Post-Trauma) or age (Lyudmila) shows how in the working.
    const sum = [
      [`${def.damage}`, ...(f.day > 1 ? [`× ${f.day}`] : [])].join(' '),
      ...(f.trauma > 0 ? [`${f.trauma} for trauma ${human.stats.trauma}`] : []),
      ...(f.age > 0 ? [`${f.age} for age ${human.info.age}`] : []),
    ].join(' + ');
    const parts = f.percent !== 0 ? `(${sum}) × ${100 + f.percent}%` : sum;
    const notes = `${f.day > 1 ? ' (by day)' : ''}${f.trauma > 0 ? ' + trauma' : ''}${f.age > 0 ? ' + age' : ''}${f.percent !== 0 ? ' (traits)' : ''}`;
    const armed = {
      formula: `${ITEMS[weapon.item].name} damage${notes} + ${SKILLS[skill].name}`,
      working: `${parts} + ${skillValue(human, skill)}`,
      result: damage + skillValue(human, skill),
    };
    const awkward = traitMod(human, 'armedFightPercent'); // Bare Knuckle
    if (awkward === 0) return armed;
    return {
      formula: `(${armed.formula}) × traits`,
      working: `(${armed.working}) × ${100 + awkward}%`,
      result: Math.max(0, Math.round((armed.result * (100 + awkward)) / 100)),
    };
  }
  const unarmed = skillValue(human, COMBAT_RULES.unarmedSkill);
  const strength = human.attributes[COMBAT_RULES.unarmedBonusAttribute];
  const knuckles = traitMod(human, 'bareFightFlat'); // Bare Knuckle
  return {
    formula: `${SKILLS[COMBAT_RULES.unarmedSkill].name} + ${ATTRIBUTES[COMBAT_RULES.unarmedBonusAttribute].name} (bare hands)${knuckles ? ' + traits' : ''}`,
    working: `${unarmed} + ${strength}${knuckles ? ` + ${knuckles}` : ''}`,
    result: unarmed + strength + knuckles,
  };
}

/** The group's total fight score: everyone's fight score added up. */
export function partyFightScore(party: readonly Member[], turn: number, foe?: Foe): Worked {
  const scores = party.map((h) => fightScore(h, turn, foe).result);
  const team = teamwork(party).result;
  return {
    formula: 'sum of everyone’s fight score + teamwork',
    working: `${scores.length ? scores.join(' + ') : '0'} + ${team}`,
    result: scores.reduce((a, b) => a + b, 0) + team,
  };
}

/** One survivor's flee skills (COMBAT_RULES.fleeSkills: Athletics). */
function fleeTotal(human: Fighter): number {
  return COMBAT_RULES.fleeSkills.reduce((sum, skill) => sum + skillValue(human, skill), 0);
}

/**
 * The number a flee roll must beat: the group's average of each survivor's
 * Athletics, plus teamwork and luck. The group escapes if a d100
 * roll comes up lower. At night it is higher by COMBAT_RULES.night.fleeBonus.
 */
export function fleeTarget(party: readonly Member[], turn: number, foe?: Foe): Worked {
  // Reckless and Cautious change what each survivor brings to a flee.
  const totals = party.map((h) => fleeTotal(h) + traitMod(h, 'fleeFlat'));
  const team = teamwork(party).result;
  const luck = groupLuck(party).result;
  const names = COMBAT_RULES.fleeSkills.map((s) => SKILLS[s].name);
  const avg =
    totals.length > 1 ? `(${totals.join(' + ')}) ÷ ${totals.length}` : `${totals[0] ?? 0}`;
  const night = isNight(turn) ? COMBAT_RULES.night.fleeBonus : 0;
  // Runners are hard to outrun; weather-bound dead are slowed by rain.
  const hordeShift =
    (hasTrait(foe, 'runners') ? -HORDE_TRAIT_RULES.runners.fleeTarget : 0) +
    (hasTrait(foe, 'weatherBound') && foe?.weather === 'rain'
      ? HORDE_TRAIT_RULES.weatherBound.rainFlee
      : 0);
  const shiftText = hordeShift > 0 ? ` + ${hordeShift}` : hordeShift < 0 ? ` − ${-hordeShift}` : '';
  // The cold slows the dead, and fog hides the way out.
  const help = fleeHelp(foe?.weather);
  return {
    formula: `average of ${names.join(' + ')}, + teamwork + luck${night ? ' + dark' : ''}${help ? ' + weather' : ''}${hordeShift ? ' ± this horde' : ''}`,
    working: `${avg} + ${team} + ${luck}${night ? ` + ${night}` : ''}${help ? ` + ${help}` : ''}${shiftText}`,
    result: round1(average(totals) + team + luck + night + help + hordeShift),
  };
}

/**
 * The number a survivor's dodge roll must come in under: their own Reflexes
 * plus their own Luck (dodging is personal, unlike the group's checks).
 * Lower on a d100 and they take no damage.
 */
export function dodgeTarget(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory'>,
  foe?: Foe,
): Worked {
  const dodge = skillValue(human, COMBAT_RULES.dodgeSkill);
  const luck = effectiveLuck(human);
  const swarm = hasTrait(foe, 'swarmers') ? HORDE_TRAIT_RULES.swarmers.dodgePenalty : 0;
  return {
    formula: `${SKILLS[COMBAT_RULES.dodgeSkill].name} + ${ATTRIBUTES[COMBAT_RULES.luckAttribute].name}${swarm ? ' − swarm' : ''}`,
    working: `${dodge} + ${luck}${swarm ? ` − ${swarm}` : ''}`,
    result: Math.max(0, dodge + luck - swarm),
  };
}

/**
 * What a blow takes from a survivor who doesn't dodge it: their share of the
 * threat left standing, less what their Endurance soaks up (half as much
 * against swarmers).
 */
export function blowDamage(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory'>,
  share: number,
  foe?: Foe,
): number {
  const toughness = Math.floor(
    skillValue(human, 'endurance') /
      (hasTrait(foe, 'swarmers') ? HORDE_TRAIT_RULES.swarmers.enduranceDivisor : 1),
  );
  return Math.max(0, share - toughness);
}

/**
 * Who might not live through fighting `threat` this turn: the blow they'd
 * take if they don't dodge, after what fighting bare-handed costs them, is
 * all the health they have. (Weapons that heal are left out: it's a warning.)
 */
export function mightDie<T extends Member>(
  party: readonly T[],
  turn: number,
  threat: number,
  foe?: Foe,
): T[] {
  const left = Math.max(0, threat - partyFightScore(party, turn, foe).result);
  const share = Math.floor(left / Math.max(1, party.length));
  return party.filter((h) => {
    const { health } = h.stats;
    if (equippedWeapon(h)) return blowDamage(h, share, foe) >= health;
    if (health <= 1) return true;
    return blowDamage(h, share, foe) >= Math.max(1, health - fightScore(h, turn, foe).result);
  });
}

/** Chance (%) that a d100 roll comes up lower than `target` (rolls 1–100). */
export function chanceBelow(target: number): number {
  return clampPercent(Math.ceil(target) - 1);
}
