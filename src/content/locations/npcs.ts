/**
 * NPC ATTITUDES
 *
 * Other survivors found at locations are generated like the player's own
 * humans, and given one of these attitudes towards the player's group.
 * `weight` is how common each attitude is, relative to the others.
 */

export interface NpcAttitudeDef {
  name: string;
  weight: number;
}

export const NPC_ATTITUDES = {
  hostile: { name: 'Hostile', weight: 1 },
  neutral: { name: 'Neutral', weight: 1 },
  friendly: { name: 'Friendly', weight: 1 },
} as const satisfies Record<string, NpcAttitudeDef>;

export type NpcAttitudeId = keyof typeof NPC_ATTITUDES;

export const NPC_ATTITUDE_IDS = Object.keys(NPC_ATTITUDES) as NpcAttitudeId[];
