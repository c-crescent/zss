import {
  FACILITY_EFFECTS,
  WEATHER_RULES,
  HUMAN_RULES,
  INFECTION_RULES,
  ITEM_RULES,
  itemDef,
  PROGRESSION_RULES,
  SURVIVAL_RULES,
  type ItemId,
} from '@/content';
import {
  gainExperience,
  needsDrain,
  traitMod,
  withPercent,
  skillValue,
  statMax,
  takeFromStack,
  type Human,
  type HumanId,
  type InventoryStack,
  type Worked,
} from './humans';
import { facilityLevel } from './base';
import {
  foodRelief,
  restRecovery,
  foodRestores,
  hasFacility,
  restExtraStressRelief,
  restStamina,
} from './base/facilityEffects';
import { applyFoodRelief, consumedVerb } from './eat';
import { gainStamina } from './stamina';
import { infectionStage, tryCleanWound } from './infection';
import { addLog } from './log';
import { missionProgress, whereabouts } from './missions';
import type { GameState } from './state';
import { hungerExtra, restHeatLoss, thirstExtraFor, travelStaminaExtraFor } from './weather';
import { unpoweredCold } from './weatherEffects';
import { bondOverMeal, placeOf } from './bonds';
import { createRng } from './rng';
import { deriveSeed, STREAMS } from './seed';

/**
 * The survival system: every turn costs hunger and thirst; being busy costs
 * stamina; resting (an order the player gives an idle survivor, see rest.ts)
 * restores stamina and eases stress; idling does neither. Survivors eat, drink
 * and use medicine on their own when they need to, and any need still low
 * at the end of the turn adds stress. Numbers are in SURVIVAL_RULES
 * (src/content/survival.ts).
 */

/**
 * What a survivor is doing this turn. `idle` means nothing at all (no
 * order); `resting` is an idle survivor ordered to rest (see rest.ts).
 * Everything else is busy. Cooking isn't an activity: the cook does it
 * alongside whatever else they do.
 */
export type Activity =
  | 'idle'
  | 'resting'
  | 'building'
  | 'crafting'
  | 'training'
  | 'travelling'
  | 'driving'
  | 'scouting'
  | 'fighting';

/**
 * What a survivor is doing at the start of turn `state.turnsElapsed`, before
 * any order to rest (that's applied by `withRest`, rest.ts): never `resting`.
 */
export function activityOf(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
  humanId: HumanId,
): Activity {
  const mission = state.missions.find((m) => m.humanIds.includes(humanId));
  if (mission) {
    const location = state.locations.find((l) => l.id === mission.locationId);
    const phase = location
      ? missionProgress(mission, location.distance, state.turnsElapsed).phase
      : 'outbound';
    if (phase === 'outbound') return mission.outboundByVehicle ? 'driving' : 'travelling';
    if (phase === 'return') return mission.returnByVehicle ? 'driving' : 'travelling';
    if (mission.kind === 'scout') return 'scouting';
    return mission.encounter ? 'fighting' : 'idle';
  }
  if (state.base.construction.some((c) => c.builderId === humanId)) return 'building';
  if (state.base.crafting?.crafterId === humanId) return 'crafting';
  if (state.base.traineeId === humanId) return 'training';
  return 'idle';
}

/** Everyone's activity this turn, by id. Taken before the turn's events change it. */
export function activitiesNow(
  state: Pick<GameState, 'humans' | 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
): Record<HumanId, Activity> {
  return Object.fromEntries(state.humans.map((h) => [h.id, activityOf(state, h.id)]));
}

/** The stats checked for stress at the end of the turn. */
const WATCHED = ['health', 'stamina', 'hunger', 'thirst'] as const;

/**
 * Turn phase: applies the turn's survival costs to everyone still alive.
 *   - everyone: −hunger, −thirst (more thirst in a heat wave, see weather.ts)
 *   - busy (travelling, scouting, fighting, building, crafting, training): −stamina
 *     (3× when training, earning 2× the experience per point; double when
 *     fighting; only SURVIVAL_RULES.drivingStaminaCost when travelling by vehicle); every point spent is gained as experience, which can level
 *     them up
 *   - resting (ordered, see rest.ts): +stamina (up to max; going over eases
 *     1 more stress), −stress; twice the stamina at a base with a Sleeping
 *     Area, 20% more again and 1 more stress eased at its level 2
 *     (restStamina, restExtraStressRelief)
 *   - idle: nothing beyond hunger and thirst
 */
export function applyNeeds(
  draft: GameState,
  activities: Readonly<Record<HumanId, Activity>>,
): void {
  const r = SURVIVAL_RULES;
  for (const human of draft.humans) {
    const s = human.stats;
    // A weapon that slows the needs (Bird of Prey) takes only a share of each loss.
    // Traits (Hearty Appetite, Camel…) change the base loss; then the weapon's share applies.
    const hungerLoss = Math.max(
      0,
      r.hungerPerTurn + traitMod(human, 'hungerPerTurn') + hungerExtra(draft), // more in a cold snap
    );
    const thirstLoss = Math.max(
      0,
      r.thirstPerTurn + traitMod(human, 'thirstPerTurn') + thirstExtraFor(draft, human), // more in a heat wave
    );
    s.hunger = Math.max(0, s.hunger - needsDrain(human, hungerLoss, draft.turnsElapsed));
    s.thirst = Math.max(0, s.thirst - needsDrain(human, thirstLoss, draft.turnsElapsed));

    const activity = activities[human.id] ?? 'idle';
    if (activity === 'idle') {
      // Adrenaline Junkie: nothing to do is stressful.
      const bored = traitMod(human, 'idleStress');
      if (bored > 0) s.stress = Math.min(statMax(human, 'stress'), s.stress + bored);
      continue;
    }
    if (activity === 'resting') {
      const atBase = whereabouts(draft, [], human.id).type === 'base';
      const restedRaw = restStamina(
        draft,
        atBase,
        Math.max(
          0,
          r.restStaminaGain +
            traitMod(human, 'restStamina') +
            (atBase ? traitMod(human, 'homeRestStamina') : 0) - // Homebody, Restless
            restHeatLoss(draft), // sluggish in a heat wave
        ),
      );
      // A cold base without power gives back only half.
      const rested =
        atBase && unpoweredCold(draft)
          ? Math.floor(restedRaw * WEATHER_RULES.coldUnpoweredRestFactor)
          : restedRaw;
      // A fever halves what rest gives back.
      const stage = infectionStage(human, draft.turnsElapsed);
      const sick = stage === 'feverish' || stage === 'critical';
      // Resting eases no stress by itself, nor by overflowing the stamina cap: only
      // the Sleeping Area (level 2) and the Latrine & Showers at the base do.
      gainStamina(human, sick ? Math.floor(rested * feverRestFactor(human)) : rested, false);
      s.stress = Math.max(0, s.stress - restExtraStressRelief(draft, atBase));
      // A Clinic: health back on a rest, and trauma eased at level 2.
      const mended = restRecovery(draft, atBase, sick);
      s.health = Math.min(statMax(human, 'health'), s.health + mended.health);
      s.trauma = Math.max(0, s.trauma - mended.trauma);
    } else {
      // Effort: stamina spent becomes experience. Fighting costs (and earns) double;
      // rain makes travelling (on foot or driving) cost more.
      // Training costs 3× and earns twice the experience per point (6× in all).
      const travel = activity === 'travelling' || activity === 'driving';
      const training = FACILITY_EFFECTS.trainingArea;
      const multiplier =
        activity === 'fighting'
          ? r.fightingStaminaMultiplier
          : activity === 'training'
            ? training.staminaMultiplier
            : 1;
      const away = whereabouts(draft, [], human.id).type !== 'base';
      const cost = Math.max(
        0,
        (activity === 'driving'
          ? r.drivingStaminaCost + traitMod(human, 'drivingStamina')
          : r.busyStaminaCost * multiplier + traitMod(human, 'busyStamina')) +
          (travel ? travelStaminaExtraFor(draft, human) : 0) +
          (away ? traitMod(human, 'awayStamina') : 0),
      );
      const spent = Math.min(s.stamina, cost);
      s.stamina -= spent;
      const perPoint =
        PROGRESSION_RULES.experiencePerStamina *
        (activity === 'training'
          ? training.experienceMultiplier * (1 + traitMod(human, 'trainingXp') / 100)
          : 1);
      const levels = gainExperience(human, spent * perPoint);
      if (levels > 0) {
        addLog(draft, {
          turn: draft.turnsElapsed,
          tone: 'success',
          message: `${human.info.firstName} reached level ${s.level}!`,
        });
      }
    }
  }
}

/** Health a medicine heals before the user's Medicine skill: ITEM_RULES.medicineHealthPerTrauma per trauma stack. */
export function medicineBaseHealth(traumaHealed: number): number {
  return traumaHealed * ITEM_RULES.medicineHealthPerTrauma;
}

/**
 * Health a medicine heals when `user` takes it: ITEM_RULES.medicineHealthPerTrauma
 * per trauma stack it heals, plus 1 per point of the user's Medicine skill.
 */
export function medicineHealth(
  traumaHealed: number,
  user: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>,
): Worked {
  const perTrauma = ITEM_RULES.medicineHealthPerTrauma;
  const skill = skillValue(user, 'medicine');
  const percent = traitMod(user, 'medicinePercent'); // Fast Healer, Slow to Heal
  const plain = medicineBaseHealth(traumaHealed) + skill;
  if (percent === 0) {
    return {
      formula: `${perTrauma} × trauma healed + Medicine`,
      working: `${perTrauma} × ${traumaHealed} + ${skill}`,
      result: plain,
    };
  }
  return {
    formula: `(${perTrauma} × trauma healed + Medicine) × traits`,
    working: `(${perTrauma} × ${traumaHealed} + ${skill}) × ${100 + percent}%`,
    result: withPercent(plain, percent),
  };
}

/**
 * What one medicine does when `user` takes it: trauma and health healed.
 * Away from the base that's `heals` trauma and medicineHealth(). At a base
 * with a Clinic the health is ×1.25 (rounded) and the best Medicine skill
 * among the survivors at the base counts instead of the user's own; from
 * Clinic level 2 it also heals 1 more trauma.
 */
export function medicineEffect(
  state: GameState,
  user: Human,
  heals: number,
): { trauma: number; health: number; formula: string; working: string } {
  const atBase = whereabouts(state, [], user.id).type === 'base';
  if (!atBase || !hasFacility(state, 'clinic')) {
    const w = medicineHealth(heals, user);
    return { trauma: heals, health: w.result, formula: w.formula, working: w.working };
  }
  const rules = FACILITY_EFFECTS.clinic;
  const skill = Math.max(
    ...state.humans
      .filter((h) => whereabouts(state, [], h.id).type === 'base')
      .map((h) => skillValue(h, 'medicine')),
    skillValue(user, 'medicine'),
  );
  const base = medicineBaseHealth(heals);
  const boosted = Math.round(base * rules.healthMultiplier);
  const extra = facilityLevel(state, 'clinic') >= rules.extraTraumaLevel ? rules.extraTrauma : 0;
  const percent = traitMod(user, 'medicinePercent');
  return {
    trauma: heals + extra,
    health: withPercent(boosted + skill, percent),
    formula: `${rules.healthMultiplier} × 15 × trauma healed + best Medicine at the base (Clinic)${percent ? ', × traits' : ''}`,
    working: `${rules.healthMultiplier} × ${base} → ${boosted}, + ${skill}${percent ? `, × ${100 + percent}%` : ''}`,
  };
}

// ── Looking after themselves ─────────────────────────────────

/** Where a survivor can take food and medicine from: their inventory, and the base's if there. */
interface Supplies {
  /** Each inventory to use, in order, with a way to save it back. */
  sources: { items: () => InventoryStack[]; save: (items: InventoryStack[]) => void }[];
}

function suppliesFor(draft: GameState, human: Human): Supplies {
  const sources: Supplies['sources'] = [
    { items: () => human.inventory, save: (items) => (human.inventory = items) },
  ];
  if (whereabouts(draft, [], human.id).type === 'base') {
    sources.push({
      items: () => draft.baseInventory,
      save: (items) => (draft.baseInventory = items),
    });
  }
  return { sources };
}

/**
 * Finds the best stack for a purpose across the supplies (in order: own
 * inventory, then the base), takes one item from it, and returns its id.
 */
function takeBest(
  supplies: Supplies,
  fits: (stack: InventoryStack) => boolean,
  order: (a: InventoryStack, b: InventoryStack) => number,
): ItemId | null {
  for (const source of supplies.sources) {
    const items = source.items();
    const candidates = items
      .map((stack, index) => ({ stack, index }))
      .filter(({ stack }) => fits(stack));
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => order(a.stack, b.stack));
    const pick = candidates[0];
    if (!pick) continue;
    source.save(takeFromStack(items, pick.index, 1).rest);
    return pick.stack.item;
  }
  return null;
}

/**
 * Turn phase: survivors look after themselves, straight away.
 *   - Hunger or thirst at or below 20: eat or drink, one item at a time,
 *     until it's above 20 or there's nothing left that helps. Food that
 *     spoils soonest is eaten first, then whatever restores the most.
 *   - Trauma at its maximum (which would kill them), or health below 20: use
 *     medicine, starting with what heals least (saving the best), until
 *     trauma is below its maximum and health is 20 or more. Each use heals
 *     both trauma and health (medicineHealth: more with a higher Medicine skill).
 * Uses their own inventory first, then the base's if they're at the base.
 */
export function lookAfterThemselves(draft: GameState): void {
  const limit = SURVIVAL_RULES.eatAtOrBelow;
  for (const human of draft.humans) {
    const supplies = suppliesFor(draft, human);
    const s = human.stats;

    for (const need of ['thirst', 'hunger'] as const) {
      eatWhile(draft, human, need, () => s[need] <= limit);
    }

    // Medicine: when trauma would kill them, or health is below the line.
    const needsMedicine = () =>
      s.trauma >= statMax(human, 'trauma') || s.health < SURVIVAL_RULES.healBelow;
    while (needsMedicine()) {
      const item = takeBest(
        supplies,
        (stack) => isHealingMedicine(stack.item),
        (a, b) => heals(a) - heals(b),
      );
      if (!item) break;
      const def = itemDef(item);
      if (def.category !== 'medicine') break;
      const effect = medicineEffect(draft, human, def.heals);
      s.trauma = Math.max(0, s.trauma - effect.trauma);
      s.health = Math.min(statMax(human, 'health'), s.health + effect.health);
      addLog(draft, {
        turn: draft.turnsElapsed,
        tone: 'warn',
        message: `${human.info.firstName} used ${def.name} to pull through (−${effect.trauma} trauma, +${effect.health} health).`,
      });
      if (def.cleansWounds) tryCleanWound(draft, human);
    }
  }
}

/**
 * Clinic: a survivor at the base whose stress is at its maximum, and who would
 * otherwise live, uses the weakest healing medicine to hand (their own, else
 * the base's) to calm down instead of dying of it. It eases
 * `calmStressPerLevel` stress per Clinic level and does nothing else. With no
 * medicine left they break as before. Called by removeDead (deaths.ts).
 */
export function calmAtClinic(draft: GameState): void {
  const eased = facilityLevel(draft, 'clinic') * FACILITY_EFFECTS.clinic.calmStressPerLevel;
  if (eased === 0) return;
  for (const human of draft.humans) {
    const s = human.stats;
    if (s.stress < statMax(human, 'stress')) continue;
    if (Math.min(s.health, s.hunger, s.thirst) <= 0) continue;
    if (s.trauma >= statMax(human, 'trauma')) continue;
    if (whereabouts(draft, [], human.id).type !== 'base') continue;
    const item = takeBest(
      suppliesFor(draft, human),
      (stack) => isHealingMedicine(stack.item),
      (a, b) => heals(a) - heals(b),
    );
    if (!item) continue;
    s.stress = Math.max(0, s.stress - eased);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: `${human.info.firstName} was close to breaking, and was calmed at the Clinic with ${itemDef(item).name} (−${eased} stress).`,
    });
  }
}

/** Extra say over what eatWhile picks: only stacks that `fits`, ranked by `order` before the usual order. */
export interface EatChoice {
  fits?: (stack: InventoryStack) => boolean;
  order?: (a: InventoryStack, b: InventoryStack) => number;
}

/**
 * Eats or drinks for `need`, one item at a time, while `keepGoing()` says so
 * and something that helps is left: own inventory first, then the base's if
 * they're there. Food that spoils soonest goes first, then whatever restores
 * the most. Each item restores what it does (more at a Dining Area), gives a
 * meal's stamina and stress relief, and is logged. Mutates the draft; returns
 * how many items were used. `choice` narrows or reorders the pick.
 */
export function eatWhile(
  draft: GameState,
  human: Human,
  need: 'hunger' | 'thirst',
  keepGoing: () => boolean,
  choice: EatChoice = {},
): number {
  const supplies = suppliesFor(draft, human);
  const atBase = whereabouts(draft, [], human.id).type === 'base';
  const s = human.stats;
  let used = 0;
  while (keepGoing()) {
    const item = takeBest(
      supplies,
      (stack) => restores(stack, need) > 0 && (choice.fits?.(stack) ?? true),
      (a, b) =>
        (choice.order?.(a, b) ?? 0) ||
        (a.expiresAtTurn ?? Infinity) - (b.expiresAtTurn ?? Infinity) ||
        restores(b, need) - restores(a, need),
    );
    if (!item) break;
    const def = itemDef(item);
    if (def.category !== 'food') break;
    // More at a base with a Dining Area.
    const gained = foodRestores(draft, atBase, def.restores, human);
    s.hunger = Math.min(statMax(human, 'hunger'), s.hunger + gained.hunger);
    s.thirst = Math.min(statMax(human, 'thirst'), s.thirst + gained.thirst);
    applyFoodRelief(
      human,
      foodRelief(draft, atBase, def.relief, human, (def.restores.hunger ?? 0) > 0),
    ); // a meal's own, and the Kitchen's for any food
    bondOverMeal(draft, human); // Mess Hall
    used++;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'info',
      message: `${human.info.firstName} ${consumedVerb(item)} ${def.name}.`,
    });
  }
  return used;
}

/** Extra say over what healWhile picks: only stacks that `fits`, ranked by `order` before the usual order. */
export interface HealChoice {
  fits?: (stack: InventoryStack) => boolean;
  order?: (a: InventoryStack, b: InventoryStack) => number;
}

/**
 * Uses medicine on `human`, one item at a time, while `keepGoing()` says so
 * and some healing medicine is left: own inventory first, then the base's if
 * they're there. Each use heals as by hand (medicineEffect), cleans a wound
 * if it can, and is logged. Mutates the draft; returns how many were used.
 */
export function healWhile(
  draft: GameState,
  human: Human,
  keepGoing: () => boolean,
  choice: HealChoice = {},
): number {
  const supplies = suppliesFor(draft, human);
  const s = human.stats;
  let used = 0;
  while (keepGoing()) {
    const item = takeBest(
      supplies,
      (stack) => isHealingMedicine(stack.item) && (choice.fits?.(stack) ?? true),
      (a, b) =>
        (choice.order?.(a, b) ?? 0) ||
        (a.expiresAtTurn ?? Infinity) - (b.expiresAtTurn ?? Infinity) ||
        heals(b) - heals(a),
    );
    if (!item) break;
    const def = itemDef(item);
    if (def.category !== 'medicine') break;
    const effect = medicineEffect(draft, human, def.heals);
    s.trauma = Math.max(0, s.trauma - effect.trauma);
    s.health = Math.min(statMax(human, 'health'), s.health + effect.health);
    used++;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${human.info.firstName} used ${def.name} (−${effect.trauma} trauma, +${effect.health} health).`,
    });
    if (def.cleansWounds) tryCleanWound(draft, human);
  }
  return used;
}

/** Whether `human` can reach any healing medicine: their own, and the base's if they're there. */
export function hasMedicineFor(state: GameState, human: Human): boolean {
  const atBase = whereabouts(state, [], human.id).type === 'base';
  const stacks = atBase ? [...human.inventory, ...state.baseInventory] : human.inventory;
  return stacks.some((stack) => isHealingMedicine(stack.item) && heals(stack) > 0);
}

/** Whether `human` can reach any food that restores `need`: their own, and the base's if they're there. */
export function hasFoodFor(state: GameState, human: Human, need: 'hunger' | 'thirst'): boolean {
  const atBase = whereabouts(state, [], human.id).type === 'base';
  const stacks = atBase ? [...human.inventory, ...state.baseInventory] : human.inventory;
  return stacks.some((stack) => restores(stack, need) > 0);
}

const restores = (stack: InventoryStack, need: 'hunger' | 'thirst') => {
  const def = itemDef(stack.item);
  return def.category === 'food' ? (def.restores[need] ?? 0) : 0;
};
/**
 * Medicine that heals. Antibiotics and the Serum treat an infection instead
 * (heals 0): they are only ever used by hand, never to "pull through".
 */
export function isHealingMedicine(item: ItemId): boolean {
  const def = itemDef(item);
  return def.category === 'medicine' && !def.treatsInfection && !def.curesInfection;
}
const heals = (stack: InventoryStack) => {
  const def = itemDef(stack.item);
  return def.category === 'medicine' ? def.heals : 0;
};

/** The share of rest a fever leaves: half, or more for someone Fever-Proof. */
function feverRestFactor(human: Human): number {
  const lost = 1 - INFECTION_RULES.stages.feverishRestMultiplier;
  return 1 - (lost * (100 + traitMod(human, 'feverPenalty'))) / 100;
}

/**
 * Turn phase, after survivors have looked after themselves: anyone with
 * health, stamina, hunger or thirst still below 20 gains 1 stress (once,
 * however many are low).
 */
/**
 * Discipline: at the base, the others' Intimidate (the best of them) may spare
 * a survivor the stress (SURVIVAL_RULES.discipline), by a roll from its own stream.
 */
function spared(draft: GameState, human: Human, tag = ''): boolean {
  if (placeOf(draft, human.id) !== 'base') return false;
  const { chancePerPoint, max } = SURVIVAL_RULES.discipline;
  const best = Math.max(
    0,
    ...draft.humans
      .filter((o) => o.id !== human.id && placeOf(draft, o.id) === 'base')
      .map((o) => skillValue(o, 'intimidate') - HUMAN_RULES.skills.min),
  );
  const chance = Math.min(max, best * chancePerPoint);
  if (chance <= 0) return false;
  const rng = createRng(
    deriveSeed(draft.seed, `${STREAMS.discipline}/turn${draft.turnsElapsed}/${human.id}${tag}`),
  );
  return rng.chance(chance);
}

/**
 * Turn phase, after applyNeeds: a cold snap with the base unpowered
 * (WEATHER_RULES.coldUnpowered…). Each survivor at the base gains stress
 * (Discipline can spare it, from its own roll) and, with stamina under the
 * limit, loses health to the cold. Power ends all of it.
 */
export function coldHardship(draft: GameState): void {
  if (!unpoweredCold(draft)) return;
  const r = WEATHER_RULES;
  for (const human of draft.humans) {
    if (placeOf(draft, human.id) !== 'base') continue;
    const s = human.stats;
    // A Sleeping Area gives somewhere to shelter: no cold stress.
    const stressTurn = draft.turnsElapsed % r.coldUnpoweredStressEveryTurns === 0;
    if (stressTurn && !hasFacility(draft, 'sleepingArea') && !spared(draft, human, '/cold')) {
      s.stress = Math.min(statMax(human, 'stress'), s.stress + r.coldUnpoweredStress);
    }
    if (s.stamina < r.coldExposureStaminaBelow) {
      s.health = Math.max(0, s.health - r.coldExposureHealth);
    }
  }
}

export function stressFromLowNeeds(draft: GameState): void {
  const r = SURVIVAL_RULES;
  for (const human of draft.humans) {
    if (WATCHED.some((stat) => human.stats[stat] < r.lowStatThreshold)) {
      if (spared(draft, human)) continue;
      human.stats.stress = Math.min(statMax(human, 'stress'), human.stats.stress + r.stressWhenLow);
    }
  }
  // Hypochondriac: someone else at their place is infected.
  for (const human of draft.humans) {
    const fear = traitMod(human, 'infectedStress');
    if (fear <= 0) continue;
    const place = placeOf(draft, human.id);
    const near = draft.humans.some(
      (other) => other.id !== human.id && other.infection && placeOf(draft, other.id) === place,
    );
    if (near) human.stats.stress = Math.min(statMax(human, 'stress'), human.stats.stress + fear);
  }
}
