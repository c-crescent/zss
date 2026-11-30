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
import type { BaseState } from './state';

const facilityId = z.enum(FACILITY_IDS as unknown as [FacilityId, ...FacilityId[]]);

/** Validates the base's properties loaded from a save. */
export const BaseStateSchema: z.ZodType<BaseState> = z
  .object({
    name: z.string().trim().min(1).max(BASE_RULES.maxNameLength),
    survivorSlots: z.number().int().min(0),
    fortification: z.number().min(0),
    fortifierIds: z.array(z.string()),
    facilities: z.array(facilityId),
    builtAtTurn: z.partialRecord(facilityId, z.number().int().nonnegative()),
    construction: z.array(
      z.object({
        facility: facilityId,
        builderId: z.string().nullable(),
        workDone: z.number().int().nonnegative(),
        spent: z.partialRecord(z.enum(CONSTRUCTION_MATERIALS), z.number().int().positive()),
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
  })
  .refine((b) => b.facilities.length + b.construction.length <= BASE_RULES.facilitySlots, {
    message: 'More facilities than slots',
  })
  .refine(
    (b) => {
      const all = [...b.facilities, ...b.construction.map((c) => c.facility)];
      return new Set(all).size === all.length;
    },
    { message: 'Each facility can only be built once' },
  )
  .refine(
    (b) => {
      const builders = b.construction.flatMap((c) => (c.builderId ? [c.builderId] : []));
      return new Set(builders).size === builders.length;
    },
    { message: 'A survivor can only build one thing at a time' },
  );
