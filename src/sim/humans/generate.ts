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
 * Generates the starting group of survivors for a run.
 *
 * Each survivor is rolled from their own random stream (`survivors/h1`,
 * `survivors/h2`, ...), so changing how one survivor is generated, or adding
 * more survivors, does not reshuffle the others.
 */
export function generateSurvivors(seed: string): Human[] {
  const humans: Human[] = [];
  const takenNames = new Set<string>();

  for (let i = 1; i <= HUMAN_RULES.startingSurvivors; i++) {
    const id: HumanId = `h${i}`;
    const rng = createRng(deriveSeed(seed, `${STREAMS.survivors}/${id}`));
    const human = generateHuman(id, rng, takenNames);
    takenNames.add(fullName(human));
    humans.push(human);
  }

  // Everyone knows everyone at the start. Each direction (A → B, B → A) is
  // rolled from its own stream, so adding survivors leaves existing pairs as
  // they were.
  const { min, max } = RELATIONSHIP_RULES.starting;
  for (const human of humans) {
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

/** Rolls one human. Draws from `rng` only, in a fixed order. */
export function generateHuman(id: HumanId, rng: Rng, takenNames = new Set<string>()): Human {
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

  // Skills: no training to begin with, then a few ranks are scattered. (Skill
  // values also include the linked attribute; see skillValue() in formulas.ts.)
  const trainedSkills = scatterPoints(rng, SKILL_IDS, {
    start: 0,
    max: MAX_TRAINED_RANKS,
    points: HUMAN_RULES.skills.startingPoints,
  });

  // Inventory: a few random starting items. (Drawn last so that adding or
  // changing items doesn't alter the rest of a seed's survivors.)
  const startingItems = ITEM_IDS.filter((item) => ITEMS[item].startingItem);
  const itemCount = rng.int(HUMAN_RULES.startingItems.min, HUMAN_RULES.startingItems.max);
  let inventory: InventoryStack[] = [];
  for (let i = 0; i < itemCount; i++) inventory = addItem(inventory, rng.pick(startingItems));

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
 * at random. Room is kept so that, after the occupation's changes are added,
 * every attribute is still within min–max:
 *   - an attribute with a +2 change is rolled no higher than max − 2;
 *   - an attribute with a −1 change is rolled at least min + 1 (that point
 *     comes out of the starting points).
 * So the total is always (min × attributes) + startingPoints + 3.
 */
export function rollAttributes(
  rng: Rng,
  changes: Partial<Record<AttributeId, number>>,
): Record<AttributeId, number> {
  const { min, max, startingPoints } = HUMAN_RULES.attributes;
  const change = (a: AttributeId) => changes[a] ?? 0;
  const floor = (a: AttributeId) => min + Math.max(0, -change(a));
  const reserved = ATTRIBUTE_IDS.reduce((sum, a) => sum + floor(a) - min, 0);

  const rolled = scatterPoints(rng, ATTRIBUTE_IDS, {
    start: floor,
    max: (a) => max - Math.max(0, change(a)),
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
