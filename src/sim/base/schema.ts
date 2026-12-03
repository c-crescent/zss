import { z } from 'zod';
import {
  BASE_RULES,
  CONSTRUCTION_MATERIALS,
  COOKING_RULES,
  FACILITY_IDS,
  ITEM_IDS,
  type FacilityId,
  type ItemId,
} from '@/content';
import { maxLevel } from './building';
import { cleanText } from '../text';
import type { BaseState } from './state';

const facilityId = z.enum(FACILITY_IDS as unknown as [FacilityId, ...FacilityId[]]);

/** Validates the base's properties loaded from a save. */
export const BaseStateSchema: z.ZodType<BaseState> = z
  .object({
    name: z
      .string()
      .min(1)
      .max(BASE_RULES.maxNameLength)
      .refine((s) => cleanText(s) === s, 'Unsafe characters in name'),
    survivorSlots: z.number().int().min(0),
    staticDefence: z.number().min(0),
    facilities: z.array(facilityId),
    builtAtTurn: z.partialRecord(facilityId, z.number().int().nonnegative()),
    levels: z.partialRecord(facilityId, z.number().int().min(1)),
    construction: z.array(
      z.object({
        facility: facilityId,
        toLevel: z.number().int().min(1),
        builderId: z.string().nullable(),
        workDone: z.number().int().nonnegative(),
        spent: z.partialRecord(z.enum(CONSTRUCTION_MATERIALS), z.number().int().positive()),
        repair: z.literal(true).exactOptional(),
        demolish: z.literal(true).exactOptional(),
      }),
    ),
    cooking: z
      .object({
        cookId: z.string(),
        ingredients: z
          .array(z.enum(ITEM_IDS as unknown as [ItemId, ...ItemId[]]))
          .min(1)
          .max(COOKING_RULES.maxIngredients),
      })
      .nullable(),
    crafting: z
      .object({
        crafterId: z.string().nullable(),
        item: z.enum(ITEM_IDS as unknown as [ItemId, ...ItemId[]]),
        workDone: z.number().int().nonnegative(),
        spent: z.partialRecord(z.enum(CONSTRUCTION_MATERIALS), z.number().int().positive()),
      })
      .nullable(),
    traineeId: z.string().nullable(),
    generator: z.object({ on: z.boolean(), fuelTurns: z.number().int().nonnegative() }),
    showeredAtTurn: z.record(z.string(), z.number().int().nonnegative()),
  })
  .refine(
    (b) =>
      b.facilities.length +
        b.construction.filter((c) => c.toLevel === 1 && !c.repair && !c.demolish).length <=
      BASE_RULES.facilitySlots,
    { message: 'More facilities than slots' },
  )
  .refine(
    (b) => {
      // Built, or being built or upgraded: each facility at most once.
      const constructing = b.construction.map((c) => c.facility);
      const built = new Set(b.facilities);
      const newBuilds = b.construction
        .filter((c) => c.toLevel === 1 && !c.repair && !c.demolish)
        .map((c) => c.facility);
      return (
        new Set(constructing).size === constructing.length &&
        built.size === b.facilities.length &&
        newBuilds.every((f) => !built.has(f))
      );
    },
    { message: 'Each facility can only be built once' },
  )
  .refine(
    (b) =>
      b.construction.every(
        (c) =>
          (c.toLevel === 1 && !c.repair && !c.demolish) ||
          (b.facilities.includes(c.facility) && c.toLevel <= maxLevel(c.facility)),
      ) && Object.entries(b.levels).every(([f, l]) => (l ?? 1) <= maxLevel(f as FacilityId)),
    { message: 'Only built facilities can be upgraded, up to their highest level' },
  )
  .refine((b) => b.construction.every((c) => !c.repair || c.facility === 'staticDefence'), {
    message: 'Only the Static Defence can be repaired',
  })
  .refine((b) => b.construction.every((c) => !(c.repair && c.demolish)), {
    message: 'A construction is a repair or a demolition, not both',
  })
  .refine(
    (b) => {
      const builders = b.construction.flatMap((c) => (c.builderId ? [c.builderId] : []));
      return new Set(builders).size === builders.length;
    },
    { message: 'A survivor can only build one thing at a time' },
  );
