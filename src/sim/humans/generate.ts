import {
  ATTRIBUTE_IDS,
  FIRST_NAMES,
  GENDER_IDS,
  GENDERS,
  HUMAN_RULES,
  LAST_NAMES,
  OCCUPATION_IDS,
  OCCUPATIONS,
  PROGRESSION_RULES,
  RELATIONSHIP_RULES,
  type AttributeId,
  FINDABLE_ITEM_IDS,
  ITEMS,
  SKILL_IDS,
  WEAPON_TYPES,
  itemDef,
  type ItemCategoryId,
  type ItemId,
  type WeaponTypeId,
} from '@/content';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import {
  MAX_TRAINED_RANKS,
  maxHealth,
  maxHunger,
  maxStamina,
  maxThirst,
  randomSurvivorLevels,
} from './formulas';
import type { Human, HumanId, InventoryStack } from './human';
import { addItem } from './inventory';
import { ensureEquipped, WEAPON_TYPE_ORDER, weaponFindWeight } from './weapons';
import { skillValue } from './formulas';
import { rollTraits, startingBond, traitMod, withTraitAttributes } from './traits';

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
      human.info.relationships[other.id] = startingBond(pairRng.int(min, max), other);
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

/** Mixed into the survivor's starting state to seed their traits' own stream. */
const TRAITS_SALT = 0x7a17c0de;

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
  /**
   * Set for a random survivor met in this week (1-based): they get a level in
   * that week's range (randomSurvivorLevels) and its skill points, spent at
   * random. Left out for the starting group, who begin at level 1.
   */
  week?: number,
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
  let trainedSkills = spreadPoints(rng, SKILL_IDS, HUMAN_RULES.skills.startingSpread);

  // Traits come from their own stream, derived from where `rng` starts (so
  // they don't take a single draw from it: names, attributes, skills and the
  // kit's rolls keep their order). They are known before the kit so a survivor
  // is armed for what they're actually good at; their attribute changes apply
  // here, before the starting stats.
  const traits = rollTraits(createRng((rng.state() ^ TRAITS_SALT) >>> 0));
  const traited = withTraitAttributes(attributes, traits);

  // A random survivor's level, drawn after the traits (their own stream) and
  // before the kit, so the weapon fits the skills they ended up with.
  let level: number = HUMAN_RULES.startingLevel;
  if (week !== undefined) {
    const range = randomSurvivorLevels(week);
    level = rng.int(range.min, range.max);
    // As if they had levelled up normally: each level gives the usual points (plus a trait's bonus, see gainExperience).
    const perLevel = PROGRESSION_RULES.skillPointsPerLevel + traitMod({ traits }, 'skillPoints');
    const points = (level - HUMAN_RULES.startingLevel) * Math.max(0, perLevel);
    trainedSkills = spendRandomly(rng, { attributes: traited, trainedSkills, traits }, points);
  }
  const body = { attributes: traited, trainedSkills, traits };

  // Inventory: a starting kit, drawn last so that changing items doesn't
  // alter the rest of a seed's survivors (see startingKit).
  const inventory = startingKit(rng, body, turn);

  return {
    id,
    info: { firstName, lastName, age, gender, occupation, relationships: {} },
    traits,
    attributes: traited,
    stats: {
      health: maxHealth(body),
      level,
      experience: 0,
      skillPoints: 0,
      stamina: maxStamina(body),
      hunger: maxHunger(body),
      thirst: maxThirst(body),
      stress: 0,
      trauma: 0,
    },
    trainedSkills,
    colourTag: null,
    thumbnail: null,
    joinedAtTurn: 0,
    inventory,
    infection: null,
  };
}

export function fullName(human: Pick<Human, 'info'>): string {
  // A renamed survivor has only a first name (see renameHuman), so no stray space.
  return `${human.info.firstName} ${human.info.lastName}`.trim();
}

/**
 * Rolls starting attributes, then applies occupation changes: the five
 * attributes other than Luck share out HUMAN_RULES.attributes.startingSpread
 * (15, 12, 10, 8, 5) in a random order; Luck is anything from 1 to 20. The
 * occupation's changes are then added, keeping each within 1–20.
 */
export function rollAttributes(
  rng: Rng,
  changes: Partial<Record<AttributeId, number>>,
): Record<AttributeId, number> {
  const { min, max, startingSpread } = HUMAN_RULES.attributes;
  // Every attribute but Luck takes one value from the spread, shuffled.
  const others = ATTRIBUTE_IDS.filter((a) => a !== 'luck');
  const pool: number[] = [...startingSpread];
  const rolled = {} as Record<AttributeId, number>;
  for (const a of others) {
    const [value] = pool.splice(rng.int(0, pool.length - 1), 1);
    rolled[a] = value ?? min;
  }
  rolled.luck = rng.int(min, max);
  // Then the occupation's changes, staying within min–max.
  return Object.fromEntries(
    ATTRIBUTE_IDS.map((a) => [a, Math.min(max, Math.max(min, rolled[a] + (changes[a] ?? 0)))]),
  ) as Record<AttributeId, number>;
}

/**
 * A new survivor's kit: one weapon for their best weapon skill (Melee
 * Weapons, Ranged Weapons or Firearms; ties go in weapon order, firearms
 * first), any weapon of that type weighted by tier (weaponFindWeight: Tier
 * 1–4 at 4 : 3 : 2 : 1); one medicine and one food, each picked from that
 * category's starting items. The weapon is equipped. Food spoils counting
 * from `turn`. One draw each, in that order.
 */
function startingKit(
  rng: Rng,
  skilled: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>,
  turn: number,
): InventoryStack[] {
  const weaponType = [...WEAPON_TYPE_ORDER].sort(
    (a, b) =>
      skillValue(skilled, WEAPON_TYPES[b].skill) - skillValue(skilled, WEAPON_TYPES[a].skill),
  )[0] as WeaponTypeId;
  const pool = (category: ItemCategoryId, fits: (id: ItemId) => boolean = () => true) => {
    const all = FINDABLE_ITEM_IDS.filter((id) => ITEMS[id].category === category && fits(id));
    const starting = all.filter((id) => ITEMS[id].startingItem);
    return starting.length > 0 ? starting : all;
  };
  const ofType = (id: ItemId) => {
    const def = itemDef(id);
    return def.category === 'weapon' && def.weaponType === weaponType;
  };
  const weapons = FINDABLE_ITEM_IDS.filter(ofType);
  let kit = addItem([], rng.pickWeighted(weapons, weaponFindWeight), 1, turn);
  for (const items of [pool('medicine'), pool('food')]) {
    kit = addItem(kit, rng.pick(items), 1, turn);
  }
  return ensureEquipped(kit);
}

/**
 * Puts `points` skill points into random skills, one at a time, skipping a
 * skill that can't take more (trained ranks or skill value at their cap).
 * Returns the new trained points; draws once per point placed.
 */
function spendRandomly(
  rng: Rng,
  body: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>,
  points: number,
): Human['trainedSkills'] {
  const trained = { ...body.trainedSkills };
  for (let n = 0; n < points; n++) {
    const open = SKILL_IDS.filter(
      (id) =>
        trained[id] < MAX_TRAINED_RANKS &&
        skillValue({ ...body, trainedSkills: trained, traits: [] }, id) < HUMAN_RULES.skills.max,
    );
    if (open.length === 0) break;
    const skill = rng.pick(open);
    trained[skill] += 1;
  }
  return trained;
}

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
