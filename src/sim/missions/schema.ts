import { z } from 'zod';
import { MISSION_KIND_IDS, type MissionKindId } from '@/content';
import type { Mission } from './mission';

export const MissionSchema = z.object({
  id: z.string(),
  kind: z.enum(MISSION_KIND_IDS as unknown as [MissionKindId, ...MissionKindId[]]),
  locationId: z.string(),
  humanIds: z.array(z.string()).min(1),
  startedAtTurn: z.number().int().nonnegative(),
  leftSiteAtTurn: z.number().int().nonnegative().optional(),
  outboundByVehicle: z.boolean().optional(),
  returnByVehicle: z.boolean().optional(),
  encounter: z.object({ threat: z.number().min(0), hostile: z.boolean().optional() }).optional(),
}) as z.ZodType<Mission>;
