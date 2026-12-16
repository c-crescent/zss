import {
  ATTRIBUTES,
  COMBAT_RULES,
  INFECTION_RULES,
  SKILLS,
  WEATHER_RULES,
  traitDef,
  type AttributeId,
  type SkillId,
  type TraitId,
  type TraitMod,
} from '@/content';
import { duration, signed } from './format';

/**
 * A trait's exact numbers in words, for its tooltip (docs/traits.md). The
 * numbers come from the trait itself; each modifier's wording says what it
 * changes, as the rule that reads it applies it. "Points" are added to a
 * percentage chance; "%" changes a number by a share of itself.
 */

const percent = (n: number) => `${signed(n)}%`;
const points = (n: number) => `${signed(n)} points`;
/** A change in turns, as time: 4 → "+1 day". */
const time = (turns: number) => `${turns < 0 ? '−' : '+'}${duration(Math.abs(turns))}`;

/** Every modifier's wording: the compiler asks for a line here when one is added. */
const MOD_TEXT: Record<TraitMod, (n: number) => string> = {
  amputationHealth: (n) => `${percent(n)} health lost to an amputation`,
  amputationTrauma: (n) => `${signed(n)} trauma from an amputation`,
  antibioticTurns: (n) => `${time(n)} held back by Antibiotics`,
  armedFightPercent: (n) => `${percent(n)} fight score with a weapon`,
  awayStamina: (n) => `${signed(n)} stamina lost each busy turn away from the base`,
  bareFightFlat: (n) => `${signed(n)} fight score bare-handed`,
  biteChance: (n) => `${points(n)} on the chance of a bite`,
  bondPerTurn: (n) => `${signed(n)} relationship towards others each turn together`,
  bondTowards: (n) => `${signed(n)} relationship from others each turn together`,
  busyStamina: (n) => `${signed(n)} stamina lost each busy turn`,
  carry: (n) => `${signed(n)} kg carried`,
  dayFight: (n) => `${percent(n)} fight score by day`,
  drivingStamina: (n) => `${signed(n)} stamina lost each turn of driving`,
  feverPenalty: (n) => `${percent(n)} fight score and rest lost to a fever`,
  fightPercent: (n) => `${percent(n)} fight score`,
  firearmDamage: (n) => `${percent(n)} firearm damage`,
  firearmWear: (n) => `${percent(n)} firearm wear`,
  fleeFlat: (n) => `${signed(n)} to their part in fleeing`,
  foodPercent: (n) => `${percent(n)} hunger and thirst restored by food`,
  gardenChance: (n) => `${n}% chance of an extra vegetable each harvest`,
  griefPercent: (n) => `${percent(n)} trauma and stress from grief`,
  heatThirst: (n) => `${signed(n)} thirst lost each turn in a heat wave`,
  homeRestStamina: (n) => `${signed(n)} stamina from each rest at the base`,
  hordeStress: (n) => `${signed(n)} stress each turn near an alerted horde`,
  hungerPerTurn: (n) => `${signed(n)} hunger lost each turn`,
  idleStress: (n) => `${signed(n)} stress each idle turn`,
  ignoreCloseQuarters: () =>
    `Spared the ${points(INFECTION_RULES.bite.closeQuarters)} on the chance of a bite bare-handed`,
  ignoreHeat: () =>
    `Spared the ${signed(WEATHER_RULES.heatWaveExtraThirst)} thirst lost each turn in a heat wave`,
  ignoreRain: () =>
    `Spared the ${signed(WEATHER_RULES.rainTravelStaminaCost)} stamina lost each turn travelling in rain`,
  incubationPercent: (n) => `${percent(n)} time before an infection turns them`,
  infectedStress: (n) => `${signed(n)} stress each turn near someone infected`,
  maxHealth: (n) => `${signed(n)} maximum health`,
  maxStamina: (n) => `${signed(n)} maximum stamina`,
  maxStress: (n) => `${signed(n)} maximum stress`,
  maxTrauma: (n) => `${signed(n)} maximum trauma`,
  mealStress: (n) => `${signed(n)} stress eased by a cooked meal`,
  medicinePercent: (n) => `${percent(n)} health from medicine`,
  meleeDamage: (n) => `${percent(n)} melee damage`,
  nightFight: (n) => `${percent(n)} fight score in the dark`,
  noNightFightPenalty: () =>
    `Spared the ${percent(Math.round((COMBAT_RULES.night.fightMultiplier - 1) * 100))} fight score in the dark`,
  patientChance: (n) =>
    `${points(n)} on the chance to clean their bite, or cut it out without a Clinic`,
  radioChance: (n) => `${points(n)} on the radio tower’s chance each turn`,
  rainStamina: (n) => `${signed(n)} stamina lost each turn travelling in rain`,
  repairPercent: (n) => `${percent(n)} durability from weapon supplies`,
  restStamina: (n) => `${signed(n)} stamina from each rest`,
  showerTrauma: (n) => `${signed(n)} trauma eased by a hot shower`,
  skillPoints: (n) => `${signed(n)} skill points each level`,
  startingBond: (n) => `${signed(n)} to others’ starting relationship with them`,
  teamworkFlat: (n) => `${signed(n)} teamwork for each relationship with them`,
  thirstPerTurn: (n) => `${signed(n)} thirst lost each turn`,
  trainingAttribute: (n) => `${points(n)} on the chance to improve an attribute in training`,
  trainingXp: (n) => `${percent(n)} XP from training`,
  uniqueBonus: (n) => `${percent(n)} to a Unique weapon’s special effects`,
  weaponWear: (n) => `${percent(n)} weapon wear`,
  workTurns: (n) => `${time(n)} to build, upgrade, demolish or craft`,
  xpPercent: (n) => `${percent(n)} XP`,
};

/** One line for each thing the trait changes: attributes, then skills, then the rest. */
export function traitEffects(id: TraitId): string[] {
  const def = traitDef(id);
  return [
    ...(Object.entries(def.attributes ?? {}) as [AttributeId, number][]).map(
      ([a, n]) => `${signed(n)} starting ${ATTRIBUTES[a].name}`,
    ),
    ...(Object.entries(def.skills ?? {}) as [SkillId, number][]).map(
      ([s, n]) => `${signed(n)} ${SKILLS[s].name}`,
    ),
    ...(Object.entries(def.mods ?? {}) as [TraitMod, number][]).map(([m, n]) => MOD_TEXT[m](n)),
  ];
}
