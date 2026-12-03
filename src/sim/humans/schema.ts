import { z } from 'zod';
import {
  ATTRIBUTE_IDS,
  COLOUR_TAG_IDS,
  THUMBNAIL_RULES,
  GENDER_IDS,
  HUMAN_RULES,
  INFECTION_RULES,
  INFECTION_SITES,
  ITEM_IDS,
  ITEM_RULES,
  itemDef,
  OCCUPATION_IDS,
  RELATIONSHIP_RULES,
  SKILL_IDS,
  TRAIT_IDS,
  TRAIT_RULES,
  traitDef,
  type ColourTagId,
  type GenderId,
  type ItemId,
  type OccupationId,
  type TraitId,
} from '@/content';
import { cleanText, isPngDataUrl } from '../text';
import { CAPPED_STATS, MAX_TRAINED_RANKS, statMax } from './formulas';
import type { Human, Infection, InventoryStack } from './human';
import { canMerge, vehicleCount } from './inventory';

/** A record with exactly the given keys, each an integer in [min, max]. */
const scores = <K extends string>(keys: readonly K[], min: number, max: number) =>
  z.record(z.enum(keys as unknown as [K, ...K[]]), z.number().int().min(min).max(max));

const atLeast0 = z.number().min(0);

const { attributes, age } = HUMAN_RULES;
const relationships = RELATIONSHIP_RULES;

/**
 * A list of item stacks (see inventory.ts for the stacking rules):
 *   - 1–99 per stack; weapons and vehicles always 1, each in its own stack
 *   - only food has an expiry turn, and all food has one
 *   - only weapons and vehicles have durability (0 up to the item's maximum)
 *   - no two stacks that could have been merged, unless one is full (99):
 *     the base overflows into extra stacks
 */
export const InventorySchema = z
  .array(
    z.object({
      item: z.enum(ITEM_IDS as unknown as [ItemId, ...ItemId[]]),
      quantity: z.number().int().min(ITEM_RULES.stack.min).max(ITEM_RULES.stack.max),
      expiresAtTurn: z.number().int().optional(),
      durability: z.number().int().min(0).optional(),
      equipped: z.literal(true).optional(),
    }),
  )
  .superRefine((stacks, ctx) => {
    stacks.forEach((s, i) => {
      const def = itemDef(s.item);
      const problem = (message: string) => ctx.addIssue({ code: 'custom', path: [i], message });
      const perishable = def.category === 'food' && def.expiresInTurns !== undefined;
      if (perishable !== (s.expiresAtTurn !== undefined)) {
        problem('Food that spoils needs an expiry turn, and only it has one');
      }
      const hasDurability = def.category === 'weapon' || def.category === 'vehicle';
      if (hasDurability !== (s.durability !== undefined)) {
        problem('Weapons and vehicles need durability, and only they have it');
      }
      if (hasDurability && s.durability !== undefined && s.durability > def.durability) {
        problem(`Durability is above ${def.name}'s maximum of ${def.durability}`);
      }
      if (hasDurability && s.quantity !== 1) problem('Weapons and vehicles never stack');
      if (s.equipped && def.category !== 'weapon') problem('Only weapons can be equipped');
      stacks.slice(0, i).forEach((earlier) => {
        const full = (x: { quantity: number }) => x.quantity >= ITEM_RULES.stack.max;
        if (
          canMerge(earlier as InventoryStack, s as InventoryStack) &&
          !full(earlier) &&
          !full(s)
        ) {
          problem('Duplicate stack');
        }
      });
    });
    if (stacks.filter((s) => s.equipped).length > 1) {
      ctx.addIssue({ code: 'custom', message: 'Only one weapon can be equipped' });
    }
  }) as z.ZodType<InventoryStack[]>;

/** The most extra turns of pause any trait gives an Antibiotic dose (Good Responder). */
const MOST_EXTRA_PAUSE = Math.max(
  0,
  ...TRAIT_IDS.map((id) => traitDef(id).mods?.antibioticTurns ?? 0),
);

/** A bite's countdown. The pause can never be longer than the cap allows. */
export const InfectionSchema: z.ZodType<Infection> = z
  .object({
    bittenAtTurn: z.number().int().nonnegative(),
    incubation: z.number().int().min(1),
    site: z.enum(INFECTION_SITES),
    cutAttempted: z.boolean(),
    cleanAttempted: z.boolean(),
    suppressedFor: z.number().int().min(0),
    suppressedTotal: z.number().int().min(0),
  })
  .refine(
    (i) =>
      i.suppressedFor <= INFECTION_RULES.antibiotics.suppressTurns + MOST_EXTRA_PAUSE &&
      i.suppressedTotal <= INFECTION_RULES.antibiotics.maxSuppressedTotal,
    { message: 'Paused for longer than antibiotics allow' },
  );

/** A name that is already clean (see cleanText), at most HUMAN_RULES.maxNameLength long. */
const nameText = (min: number) =>
  z
    .string()
    .min(min)
    .max(HUMAN_RULES.maxNameLength)
    .refine((s) => cleanText(s) === s, 'Unsafe characters in name');

/** Validates a Human loaded from a save. Must match the Human interface. */
export const HumanSchema: z.ZodType<Human> = z
  .object({
    id: z.string(),
    info: z.object({
      firstName: nameText(1),
      lastName: nameText(0),
      age: z.number().int().min(age.min),
      gender: z.enum(GENDER_IDS as unknown as [GenderId, ...GenderId[]]),
      occupation: z.enum(OCCUPATION_IDS as unknown as [OccupationId, ...OccupationId[]]),
      relationships: z.record(z.string(), z.number().min(relationships.min).max(relationships.max)),
    }),
    traits: z
      .array(z.enum(TRAIT_IDS as unknown as [TraitId, ...TraitId[]]))
      .max(TRAIT_RULES.perSurvivor)
      .refine((ids) => new Set(ids).size === ids.length, 'Duplicate trait')
      .refine(
        (ids) => ids.every((a) => ids.every((b) => !traitDef(a).excludes?.includes(b))),
        'Traits that exclude each other',
      ),
    attributes: scores(ATTRIBUTE_IDS, attributes.min, attributes.max),
    stats: z.object({
      health: z.number().min(0),
      level: z.number().int().min(1),
      experience: z.number().min(0),
      skillPoints: z.number().int().min(0),
      stamina: atLeast0,
      hunger: atLeast0,
      thirst: atLeast0,
      stress: atLeast0,
      trauma: atLeast0,
    }),
    trainedSkills: scores(SKILL_IDS, 0, MAX_TRAINED_RANKS),
    colourTag: z.enum(COLOUR_TAG_IDS as unknown as [ColourTagId, ...ColourTagId[]]).nullable(),
    joinedAtTurn: z.number().int().nonnegative(),
    thumbnail: z
      .string()
      .refine((url) => isPngDataUrl(url, THUMBNAIL_RULES.maxLength), 'Not a PNG picture')
      .nullable(),
    inventory: InventorySchema.refine(
      (stacks) => vehicleCount(stacks) <= ITEM_RULES.maxVehiclesPerSurvivor,
      { message: 'A survivor can only have one vehicle' },
    ),
    infection: InfectionSchema.nullable(),
  })
  // Maximums are formulas of the human's own attributes and skills.
  .superRefine((human, ctx) => {
    for (const stat of CAPPED_STATS) {
      const max = statMax(human, stat);
      if (human.stats[stat] > max) {
        ctx.addIssue({
          code: 'custom',
          path: ['stats', stat],
          message: `${stat} ${human.stats[stat]} is above its maximum of ${max}`,
        });
      }
    }
  });
