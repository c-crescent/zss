import { z } from 'zod';
import {
  CACHE_IDS,
  HORDE_TRAIT_IDS,
  LOCATION_RULES,
  LOCATION_TYPE_IDS,
  NPC_ATTITUDE_IDS,
  ZOMBIE_TIER_IDS,
  type CacheId,
  type HordeTraitId,
  type LocationTypeId,
  type NpcAttitudeId,
  type ZombieTierId,
} from '@/content';
import { HumanSchema, InventorySchema } from '../humans';
import type { Location } from './location';

const oneOf = <T extends string>(ids: readonly T[]) => z.enum(ids as unknown as [T, ...T[]]);

/** Validates a Location loaded from a save. Must match the Location interface. */
// Cast like MissionSchema: zod types optional fields as `T | undefined`.
export const LocationSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: oneOf<LocationTypeId>(LOCATION_TYPE_IDS).nullable(),
    cache: oneOf<CacheId>(CACHE_IDS).optional(),
    week: z.number().int().min(1),
    touchedAtTurn: z.number().int().nonnegative(),
    distance: z.number().int().min(LOCATION_RULES.distance.min).max(LOCATION_RULES.distance.max),
    scouted: z.boolean(),
    hidden: z.object({
      zombies: oneOf<ZombieTierId>(ZOMBIE_TIER_IDS),
      traits: z.array(oneOf<HordeTraitId>(HORDE_TRAIT_IDS)).optional(),
      items: InventorySchema,
      npc: z
        .object({
          human: HumanSchema,
          attitude: oneOf<NpcAttitudeId>(NPC_ATTITUDE_IDS),
          declined: z.boolean().optional(),
        })
        .nullable(),
    }),
  })
  // A special location has a cache and no type; a normal one a type and no cache.
  .refine((l) => (l.type === null) === (l.cache !== undefined), {
    message: 'A location has either a type or a cache',
  }) as z.ZodType<Location>;
