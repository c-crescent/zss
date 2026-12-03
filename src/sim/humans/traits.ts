import {
  ATTRIBUTE_IDS,
  HUMAN_RULES,
  RELATIONSHIP_RULES,
  TRAIT_IDS,
  TRAIT_RULES,
  traitDef,
  type AttributeId,
  type SkillId,
  type TraitId,
  type TraitMod,
} from '@/content';
import type { Rng } from '../rng';
import type { Human } from './human';

/**
 * Traits: what a survivor is like, rolled once at creation and never changed
 * (design: docs/traits.md; numbers in src/content/humans/traits.ts).
 *
 * Rules read a trait's effect through traitMod() / traitSkill(), never by
 * looking at trait ids, so a new trait needs no new code unless it needs a
 * new modifier.
 */

type Traited = Pick<Human, 'traits'>;

/** The sum of a modifier over all of a survivor's traits (0 if none has it). */
export function traitMod(human: Traited, mod: TraitMod): number {
  let total = 0;
  for (const id of human.traits) total += traitDef(id).mods?.[mod] ?? 0;
  return total;
}

/** Flat change to a skill from a survivor's traits. */
export function traitSkill(human: Traited, skill: SkillId): number {
  let total = 0;
  for (const id of human.traits) total += traitDef(id).skills?.[skill] ?? 0;
  return total;
}

/** `value` changed by a percentage modifier (+15 is 15% more), rounded to the nearest whole. */
export function withPercent(value: number, percent: number): number {
  return Math.round((value * (100 + percent)) / 100);
}

/**
 * A starting relationship towards `target`: the rolled points, changed by
 * the target's traits (Well Liked, Bad Reputation), within the limits.
 */
export function startingBond(rolled: number, target: Traited): number {
  const { min, max } = RELATIONSHIP_RULES;
  return Math.min(max, Math.max(min, rolled + traitMod(target, 'startingBond')));
}

/**
 * Rolls a survivor's traits: the first from boons and mixed traits, the
 * second from flaws and mixed ones (so everyone has something that helps and
 * something that costs), skipping any trait excluded by one already held,
 * weighted by rarity. Draws from `rng` only, in a fixed order.
 */
export function rollTraits(rng: Rng): TraitId[] {
  const held: TraitId[] = [];
  const slots: readonly (readonly string[])[] = [
    ['boon', 'mixed'],
    ['flaw', 'mixed'],
  ];
  for (let i = 0; i < TRAIT_RULES.perSurvivor; i++) {
    const kinds = slots[i] ?? ['boon', 'flaw', 'mixed'];
    const pool = TRAIT_IDS.filter((id) => {
      const def = traitDef(id);
      if (!kinds.includes(def.kind) || held.includes(id)) return false;
      return !held.some((h) => traitDef(h).excludes?.includes(id));
    });
    held.push(rng.pickWeighted(pool, (id) => TRAIT_RULES.rarityWeights[traitDef(id).rarity]));
  }
  return held;
}

/** Starting attributes with the traits' changes added, each kept within the limits. */
export function withTraitAttributes(
  attributes: Record<AttributeId, number>,
  traits: readonly TraitId[],
): Record<AttributeId, number> {
  const { min, max } = HUMAN_RULES.attributes;
  return Object.fromEntries(
    ATTRIBUTE_IDS.map((a) => {
      const change = traits.reduce((sum, id) => sum + (traitDef(id).attributes?.[a] ?? 0), 0);
      return [a, Math.min(max, Math.max(min, attributes[a] + change))];
    }),
  ) as Record<AttributeId, number>;
}
