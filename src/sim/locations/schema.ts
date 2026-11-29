import { z } from 'zod';
import {
  LOCATION_RULES,
  LOCATION_TYPE_IDS,
  NPC_ATTITUDE_IDS,
  ZOMBIE_TIER_IDS,
  type LocationTypeId,
  type NpcAttitudeId,
  type ZombieTierId,
} from '@/content';
import { HumanSchema, InventorySchema } from '../humans';
import type { Location } from './location';

const oneOf = <T extends string>(ids: readonly T[]) => z.enum(ids as unknown as [T, ...T[]]);

/** Validates a Location loaded from a save. Must match the Location interface. */
// Cast like MissionSchema: zod types optional fields as `T | undefined`.
export const LocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: oneOf<LocationTypeId>(LOCATION_TYPE_IDS),
  week: z.number().int().min(1),
  distance: z.number().int().min(LOCATION_RULES.distance.min).max(LOCATION_RULES.distance.max),
  scouted: z.boolean(),
  hidden: z.object({
    zombies: oneOf<ZombieTierId>(ZOMBIE_TIER_IDS),
    items: InventorySchema,
    npc: z
      .object({
        human: HumanSchema,
        attitude: oneOf<NpcAttitudeId>(NPC_ATTITUDE_IDS),
        declined: z.boolean().optional(),
      })
      .nullable(),
  }),
}) as z.ZodType<Location>;
