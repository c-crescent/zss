import {
  ATTRIBUTE_IDS,
  FIRST_NAMES,
  GENDER_IDS,
  GENDERS,
  HUMAN_RULES,
  LAST_NAMES,
  OCCUPATION_IDS,
  OCCUPATIONS,
  RELATIONSHIP_RULES,
  type AttributeId,
  ITEM_IDS,
  ITEMS,
  SKILL_IDS,
} from '@/content';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { MAX_TRAINED_RANKS, maxHealth, maxHunger, maxStamina, maxThirst } from './formulas';
import type { Human, HumanId, InventoryStack } from './human';
import { addItem } from './inventory';

/**
 * The candidates offered when starting a run: `recruitment.rounds` rounds of
 * `recruitment.choicesPerRound` survivors each, all with different names.
 *
 * Each candidate is rolled from their own random stream (`survivors/r1c2` is
 * round 1, choice 2), so the same seed always offers the same candidates,
 * and changing how one is generated doesn't reshuffle the others.
 */
export function recruitCandidates(seed: string): Human[][] {
  const { rounds, choicesPerRound } = HUMAN_RULES.recruitment;
  const takenNames = new Set<string>();
  return Array.from({ length: rounds }, (_, r) =>
    Array.from({ length: choicesPerRound }, (_, c) => {
      const id: HumanId = `r${r + 1}c${c + 1}`;
      const rng = createRng(deriveSeed(seed, `${STREAMS.survivors}/${id}`));
      const human = generateHuman(id, rng, takenNames);
      takenNames.add(fullName(human));
      return human;
    }),
  );
}

/**
 * Turns the recruited survivors into the starting group: they get the ids
 * h1, h2, … in the order they were picked, and their relationships towards
 * each other are rolled (only now, once the group is known).
 */
export function startingGroup(seed: string, picks: readonly Human[]): Human[] {
  const humans = picks.map((h, i) => ({ ...structuredClone(h), id: `h${i + 1}` }));

  // Each direction (A → B, B → A) is rolled from its own stream.
  const { min, max } = RELATIONSHIP_RULES.starting;
  for (const human of humans) {
    human.info.relationships = {};
    for (const other of humans) {
      if (other.id === human.id) continue;
      const pairRng = createRng(
        deriveSeed(seed, `${STREAMS.relationships}/${human.id}/${other.id}`),
      );
      human.info.relationships[other.id] = pairRng.int(min, max);
    }
  }
  return humans;
}

/**
 * A default starting group, as if the first candidate were picked every
 * round. Used when a run is started without the recruit flow (e.g. tests).
 */
export function generateSurvivors(seed: string): Human[] {
  return startingGroup(
    seed,
    recruitCandidates(seed)
      .map((round) => round[0])
      .filter((h): h is Human => h !== undefined),
  );
}

/**
 * Rolls one human. Draws from `rng` only, in a fixed order. `turn` is when
 * they're found: their starting food spoils counting from then (0 for the
 * starting group; the week a location appears, for NPCs).
 */
export function generateHuman(
  id: HumanId,
  rng: Rng,
  takenNames = new Set<string>(),
  turn = 0,
): Human {
  // Personal info
  const gender = rng.pickWeighted(GENDER_IDS, (g) => GENDERS[g].weight);
  let firstName: string;
  let lastName: string;
  let attempts = 0;
  do {
    const pool = rng.pick(GENDERS[gender].namePools);
    firstName = rng.pick(FIRST_NAMES[pool]);
    lastName = rng.pick(LAST_NAMES);
    attempts++;
  } while (takenNames.has(`${firstName} ${lastName}`) && attempts < 50);

  const age = rng.int(HUMAN_RULES.age.min, HUMAN_RULES.age.max);
  const occupation = rng.pick(OCCUPATION_IDS);

  // Attributes: random, then adjusted by occupation.
  const attributes = rollAttributes(rng, OCCUPATIONS[occupation].attributes);

  // Skills: no training to begin with, then each number in the starting
  // spread goes to a different random skill. (Skill values also include the
  // linked attribute; see skillValue() in formulas.ts.)
  const trainedSkills = spreadPoints(rng, SKILL_IDS, HUMAN_RULES.skills.startingSpread);

  // Inventory: a few random starting items. (Drawn last so that adding or
  // changing items doesn't alter the rest of a seed's survivors.)
  const startingItems = ITEM_IDS.filter((item) => ITEMS[item].startingItem);
  const itemCount = rng.int(HUMAN_RULES.startingItems.min, HUMAN_RULES.startingItems.max);
  let inventory: InventoryStack[] = [];
  for (let i = 0; i < itemCount; i++) {
    inventory = addItem(inventory, rng.pick(startingItems), 1, turn);
  }

  return {
    id,
    info: { firstName, lastName, age, gender, occupation, relationships: {} },
    attributes,
    stats: {
      health: maxHealth({ attributes, trainedSkills }),
      level: HUMAN_RULES.startingLevel,
      experience: 0,
      skillPoints: 0,
      stamina: maxStamina({ attributes, trainedSkills }),
      hunger: maxHunger({ attributes, trainedSkills }),
      thirst: maxThirst({ attributes, trainedSkills }),
      stress: 0,
      trauma: 0,
    },
    trainedSkills,
    inventory,
  };
}

export function fullName(human: Pick<Human, 'info'>): string {
  return `${human.info.firstName} ${human.info.lastName}`;
}

/**
 * Rolls starting attributes, then applies occupation changes.
 *
 * Every attribute starts at the minimum and the starting points are scattered
 * at random, never rolling one above `startingMax` (8). Room is kept so that,
 * after the occupation's changes are added, every attribute is still within
 * min–max:
 *   - an attribute with a +2 change is rolled no higher than max − 2 (or 8,
 *     whichever is lower);
 *   - an attribute with a −1 change is rolled at least min + 1 (that point
 *     comes out of the starting points).
 * So the total is always (min × attributes) + startingPoints + 3.
 */
export function rollAttributes(
  rng: Rng,
  changes: Partial<Record<AttributeId, number>>,
): Record<AttributeId, number> {
  const { min, max, startingPoints, startingMax } = HUMAN_RULES.attributes;
  const change = (a: AttributeId) => changes[a] ?? 0;
  const floor = (a: AttributeId) => min + Math.max(0, -change(a));
  const reserved = ATTRIBUTE_IDS.reduce((sum, a) => sum + floor(a) - min, 0);

  const rolled = scatterPoints(rng, ATTRIBUTE_IDS, {
    start: floor,
    max: (a) => Math.min(startingMax, max - Math.max(0, change(a))),
    points: startingPoints - reserved,
  });
  return Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, rolled[a] + change(a)])) as Record<
    AttributeId,
    number
  >;
}

/**
 * Sets every key to `start`, then hands out `points` one at a time to random
 * keys, never taking a key above `max`. `start` and `max` can vary per key.
 */
/**
 * Every key at 0, then each amount in `spread` is given to a different
 * random key (capped at MAX_TRAINED_RANKS). Draws once per amount, in order.
 */
function spreadPoints<K extends string>(
  rng: Rng,
  keys: readonly K[],
  spread: readonly number[],
): Record<K, number> {
  const values = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  const open = [...keys];
  for (const amount of spread) {
    if (open.length === 0) break;
    const index = rng.int(0, open.length - 1);
    const [key] = open.splice(index, 1);
    if (key !== undefined) values[key] = Math.min(MAX_TRAINED_RANKS, amount);
  }
  return values;
}

function scatterPoints<K extends string>(
  rng: Rng,
  keys: readonly K[],
  rules: {
    start: number | ((key: K) => number);
    max: number | ((key: K) => number);
    points: number;
  },
): Record<K, number> {
  const at = (v: number | ((key: K) => number), k: K) => (typeof v === 'function' ? v(k) : v);
  const values = Object.fromEntries(keys.map((k) => [k, at(rules.start, k)])) as Record<K, number>;
  for (let i = 0; i < rules.points; i++) {
    const open = keys.filter((k) => values[k] < at(rules.max, k));
    if (open.length === 0) break;
    values[rng.pick(open)] += 1;
  }
  return values;
}
