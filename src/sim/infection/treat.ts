import { produce } from 'immer';
import { HUMAN_RULES, INFECTION_RULES, type AttributeId } from '@/content';
import { hasFacility } from '../base';
import { removeSurvivor } from '../deaths';
import { griefFor, type GriefTable } from '../grief';
import { gameOverBlock } from '../gameOver';
import {
  CAPPED_STATS,
  effectiveLuck,
  traitMod,
  maxTrauma,
  skillValue,
  statMax,
  takeFromStack,
  type Human,
  type HumanId,
  type Worked,
} from '../humans';
import { addLog } from '../log';
import { whereabouts } from '../missions';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { timeLeftText } from './bite';
import { infectionStage } from './clock';

/**
 * Treating a bite (docs/infection.md). Every treatment is an instant action
 * with a `can…` check that returns a reason or null, and a pure
 * `(state, …) → state` that leaves the state unchanged when refused.
 * Medicine items act on whoever holds them: the three medicines (Antiseptic,
 * Antibiotics, Serum) are used through `applyMedicine` (src/sim/medicine.ts),
 * which calls the pieces here. Amputation and putting a survivor down have
 * their own actions.
 *
 * Rolls are "under the chance" on a stream per survivor per turn, never the
 * turns stream: `infection/clean/<id>/turn<n>`, `infection/amputate/<id>/turn<n>`.
 */

const R = INFECTION_RULES;
const atBase = (state: GameState, id: HumanId) => whereabouts(state, [], id).type === 'base';
const findHuman = (state: GameState, id: HumanId) => state.humans.find((h) => h.id === id);

// ── Cleaning the wound (Antiseptic) ─────────────────────────

/**
 * The Medicine skill that counts for treating `human`: their own, or, at a
 * base with a Clinic, the best at the base (the Clinic rule for medicine).
 */
export function medicSkill(state: GameState, human: Human): number {
  if (!atBase(state, human.id) || !hasFacility(state, 'clinic')) {
    return skillValue(human, 'medicine');
  }
  return Math.max(
    skillValue(human, 'medicine'),
    ...state.humans.filter((h) => atBase(state, h.id)).map((h) => skillValue(h, 'medicine')),
  );
}

/** Whether cleaning can still stop `human`'s bite: Bitten stage, in the window, not tried yet. */
export function cleanApplies(state: GameState, human: Pick<Human, 'infection'>): boolean {
  const i = human.infection;
  if (!i || i.cleanAttempted) return false;
  return (
    infectionStage(human, state.turnsElapsed) === 'bitten' &&
    state.turnsElapsed - i.bittenAtTurn <= R.clean.windowTurns
  );
}

/** The chance (%) of cleaning the wound in time: 40 + Medicine + Luck, at most 95, less for a body bite. */
export function cleanChance(state: GameState, human: Human): Worked {
  const skill = medicSkill(state, human);
  const luck = effectiveLuck(human);
  const body = human.infection?.site === 'body' ? R.clean.bodyPenalty : 0;
  const patient = traitMod(human, 'patientChance'); // Easy and Bad Patient
  const raw = Math.min(R.clean.max, R.clean.base + skill + luck) - body + patient;
  return {
    formula: `${R.clean.base} + Medicine + Luck, at most ${R.clean.max}${body ? `, less ${body} for a body bite` : ''}${patient ? ', + traits' : ''}`,
    working: `${R.clean.base} + ${skill} + ${luck}${body ? ` − ${body}` : ''}${patient ? ` ${patient > 0 ? '+' : '−'} ${Math.abs(patient)}` : ''}`,
    result: Math.min(100, Math.max(0, raw)),
    unit: '%',
  };
}

/**
 * Antiseptic has just been used on `human` (by hand or on their own): if
 * their bite can still be cleaned, rolls for it. Success removes the
 * infection; failure ends the window for this bite. Mutates the draft.
 */
export function tryCleanWound(draft: GameState, human: Human): void {
  const i = human.infection;
  if (!i || !cleanApplies(draft, human)) return;
  const chance = cleanChance(draft, human).result;
  const rng = createRng(
    deriveSeed(draft.seed, `${STREAMS.infection}/clean/${human.id}/turn${draft.turnsElapsed}`),
  );
  const name = human.info.firstName;
  if (rng.int(0, 99) < chance) {
    human.infection = null;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${name} cleaned the wound in time. No infection.`,
    });
  } else {
    i.cleanAttempted = true;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'danger',
      message: `${name} cleaned the wound, but the infection has taken hold.`,
    });
  }
}

// ── Antibiotics ─────────────────────────────────────────────

/** Why Antibiotics can't be used on `human` now, or null. */
/** Turns one Antibiotic pauses the countdown for this survivor: the usual dose, changed by their traits (Good Responder, Allergic), at least 4. */
export function antibioticDose(human: Pick<Human, 'traits'>): number {
  return Math.max(4, R.antibiotics.suppressTurns + traitMod(human, 'antibioticTurns'));
}

export function antibioticsBlock(human: Human): string | null {
  const i = human.infection;
  const name = human.info.firstName;
  if (!i) return `${name} isn’t infected.`;
  const rules = R.antibiotics;
  if (i.suppressedTotal >= rules.maxSuppressedTotal) {
    return `${name}’s infection can’t be held back any longer.`;
  }
  if (i.suppressedFor >= antibioticDose(human))
    return `${name} is already as protected as it gets.`;
  return null;
}

/**
 * Pauses the countdown: `suppressedFor` is topped up to the dose (never
 * shortened), within what's left of the total allowed pause. Mutates the draft.
 */
export function applyAntibiotics(draft: GameState, human: Human): void {
  const i = human.infection;
  if (!i) return;
  const rules = R.antibiotics;
  const room = rules.maxSuppressedTotal - i.suppressedTotal;
  i.suppressedFor = Math.min(Math.max(i.suppressedFor, antibioticDose(human)), room);
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'warn',
    message: `${human.info.firstName} took antibiotics. The infection is held back for ${timeLeftText(i.suppressedFor)}.`,
  });
}

// ── The Serum ───────────────────────────────────────────────

/** Why the Serum can't be used on `human`, or null. */
export const cureBlock = (human: Human): string | null =>
  human.infection ? null : `${human.info.firstName} isn’t infected.`;

/** Removes the infection, at any stage. Mutates the draft. */
export function applyCure(draft: GameState, human: Human): void {
  if (!human.infection) return;
  human.infection = null;
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    message: `${human.info.firstName} was cured.`,
  });
}

// ── Amputation ──────────────────────────────────────────────

export type AmputationKind = 'clinic' | 'improvised';

export interface AmputationPlan {
  kind: AmputationKind;
  /** Improvised only: the chance (%) it works. */
  chance: Worked | null;
  /** Health, trauma and attributes it costs when it works (health for the patient as they are now). */
  price: { health: number; trauma: number; loses: Partial<Record<AttributeId, number>> };
  /** Improvised only: health lost when it goes wrong (and 2 trauma; the infection stays). */
  botchedHealth: number | null;
}

/** Where the bandages come from: the patient's own, or base storage when they're at the base. */
function bandageSource(state: GameState, human: Human): 'own' | 'base' | null {
  if (human.inventory.some((s) => s.item === 'bandages')) return 'own';
  if (atBase(state, human.id) && state.baseInventory.some((s) => s.item === 'bandages')) {
    return 'base';
  }
  return null;
}

/** What cutting `humanId` would cost and risk, or null if they aren't infected. */
export function amputationPlan(state: GameState, humanId: HumanId): AmputationPlan | null {
  const human = findHuman(state, humanId);
  const i = human?.infection;
  if (!human || !i) return null;
  const clinic = atBase(state, human.id) && hasFacility(state, 'clinic');
  const price = R.amputation.price[i.site];
  const a = R.amputation;
  const extraTrauma = clinic ? 0 : a.improvised.extraTrauma;
  const health = Math.ceil(
    (human.stats.health * price.healthShare * (100 + traitMod(human, 'amputationHealth'))) / 100,
  ); // Pain Tolerant
  const body = i.site === 'body' ? a.improvised.bodyPenalty : 0;
  const skill = skillValue(human, 'medicine');
  const luck = effectiveLuck(human);
  const patient = traitMod(human, 'patientChance');
  return {
    kind: clinic ? 'clinic' : 'improvised',
    chance: clinic
      ? null
      : {
          formula: `${a.improvised.base} + Medicine + Luck, at most ${a.improvised.max}${body ? `, less ${body} for a body bite` : ''}${patient ? ', + traits' : ''}`,
          working: `${a.improvised.base} + ${skill} + ${luck}${body ? ` − ${body}` : ''}${patient ? ` ${patient > 0 ? '+' : '−'} ${Math.abs(patient)}` : ''}`,
          result: Math.min(
            100,
            Math.max(
              0,
              Math.min(a.improvised.max, a.improvised.base + skill + luck) - body + patient,
            ),
          ),
          unit: '%',
        },
    price: {
      health,
      trauma: Math.max(0, price.trauma + extraTrauma + traitMod(human, 'amputationTrauma')),
      loses: price.loses,
    },
    botchedHealth: clinic ? null : Math.ceil(human.stats.health * a.botched.healthShare),
  };
}

/** Why `humanId` can't be cut now, or null. */
export function canAmputate(state: GameState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = findHuman(state, humanId);
  if (!human) return 'Unknown survivor.';
  const name = human.info.firstName;
  if (!human.infection) return `${name} isn’t infected.`;
  if (infectionStage(human, state.turnsElapsed) === 'critical') {
    return `${name} is too far gone to cut.`;
  }
  if (!bandageSource(state, human)) return 'Needs Bandages, with them or in base storage.';
  const plan = amputationPlan(state, humanId);
  if (plan?.kind === 'clinic' && human.stats.health < R.amputation.clinicMinHealth) {
    return `${name} needs at least ${R.amputation.clinicMinHealth} health to be cut safely at the Clinic.`;
  }
  if (plan?.kind === 'improvised' && human.infection.cutAttempted) {
    return 'The improvised cut failed. Only a Clinic can try again.';
  }
  return null;
}

/** The loss of attributes and the shrinking of every capped stat to its new maximum. */
function loseAttributes(human: Human, loses: Partial<Record<AttributeId, number>>): void {
  for (const [id, amount] of Object.entries(loses) as [AttributeId, number][]) {
    human.attributes[id] = Math.max(HUMAN_RULES.attributes.min, human.attributes[id] - amount);
  }
  for (const stat of CAPPED_STATS) {
    human.stats[stat] = Math.min(human.stats[stat], statMax(human, stat));
  }
}

const LOST: Record<'arm' | 'leg' | 'body', (name: string) => string> = {
  arm: (n) => `${n} lost an arm to stop the bite.`,
  leg: (n) => `${n} lost a leg to stop the bite.`,
  body: (n) => `${n} had the bitten flesh cut out of their side.`,
};

/**
 * Cuts out a bite (instant): uses a Bandages item, then either the safe
 * Clinic cut (always works, at the base) or an improvised one (a roll). Works:
 * the infection is gone at the site's price. Botched: it stays, and costs
 * health and trauma. Unchanged if refused (see canAmputate).
 */
export function amputate(state: GameState, humanId: HumanId): GameState {
  if (canAmputate(state, humanId)) return state;
  const plan = amputationPlan(state, humanId);
  if (!plan) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    const infection = human?.infection;
    if (!human || !infection) return;
    const name = human.info.firstName;
    const source = bandageSource(draft, human);

    // The bandages go whichever way it turns out.
    if (source === 'own') {
      const index = human.inventory.findIndex((s) => s.item === 'bandages');
      human.inventory = takeFromStack(human.inventory, index, 1).rest;
    } else if (source === 'base') {
      const index = draft.baseInventory.findIndex((s) => s.item === 'bandages');
      draft.baseInventory = takeFromStack(draft.baseInventory, index, 1).rest;
    }

    const turn = draft.turnsElapsed;
    if (plan.kind === 'improvised') {
      const rng = createRng(
        deriveSeed(draft.seed, `${STREAMS.infection}/amputate/${human.id}/turn${turn}`),
      );
      const works = rng.int(0, 99) < (plan.chance?.result ?? 0);
      if (!works) {
        infection.cutAttempted = true;
        human.stats.health = Math.max(0, human.stats.health - (plan.botchedHealth ?? 0));
        human.stats.trauma = Math.min(
          maxTrauma(human),
          human.stats.trauma + R.amputation.botched.trauma,
        );
        addLog(draft, {
          turn,
          tone: 'danger',
          message: `${name}’s improvised cut went wrong. The infection stays.`,
        });
        return;
      }
    }

    // It worked: the price. An improvised cut can't kill on its own.
    const left = human.stats.health - plan.price.health;
    human.stats.health = plan.kind === 'improvised' ? Math.max(1, left) : left;
    human.stats.trauma = Math.min(maxTrauma(human), human.stats.trauma + plan.price.trauma);
    loseAttributes(human, plan.price.loses);
    const site = infection.site;
    human.infection = null;
    addLog(draft, { turn, tone: 'warn', message: LOST[site](name) });
  });
}

// ── Mercy ───────────────────────────────────────────────────

/** Why `humanId` can't be put down, or null. */
export function canPutDown(state: GameState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = findHuman(state, humanId);
  if (!human) return 'Unknown survivor.';
  return human.infection ? null : `${human.info.firstName} isn’t infected.`;
}

/** Grief for putting someone down: INFECTION_RULES.putDown's trauma, no stress. */
const PUT_DOWN_GRIEF: GriefTable = Object.fromEntries(
  Object.entries(R.putDown).map(([tier, trauma]) => [tier, { trauma, stress: 0 }]),
);

/**
 * Who would take trauma if `humanId` were put down, and how much: those
 * close to them (half, rounded down, for those elsewhere; grief.ts).
 */
export function putDownGrief(
  state: GameState,
  humanId: HumanId,
): { name: string; trauma: number }[] {
  const human = findHuman(state, humanId);
  if (!human) return [];
  return griefFor(state, human, PUT_DOWN_GRIEF).map(({ name, trauma }) => ({ name, trauma }));
}

/**
 * Puts an infected survivor down (instant): they die ("Put down after a
 * bite"), their belongings stay where they fell, and those at the same place
 * who were close to them take trauma (INFECTION_RULES.putDown; half, rounded
 * down, for those elsewhere). Unchanged if
 * refused.
 */
export function putDown(state: GameState, humanId: HumanId): GameState {
  if (canPutDown(state, humanId)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    removeSurvivor(
      draft,
      human,
      PUT_DOWN_CAUSE,
      (name, place) => `${name} was put down after a bite at ${place}.`,
      PUT_DOWN_GRIEF,
    );
  });
}

/** The cause written to `fallen` when a survivor is put down. */
export const PUT_DOWN_CAUSE = 'Put down after a bite';
