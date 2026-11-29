/**
 * NPC ATTITUDES
 *
 * Other survivors found at locations are generated like the player's own
 * humans, and given one of these attitudes towards the player's group.
 * `weight` is how common each attitude is, relative to the others.
 * `hint` is the tooltip on the attitude, telling the player what to expect.
 */

export interface NpcAttitudeDef {
  name: string;
  weight: number;
  hint: string;
}

export const NPC_ATTITUDES = {
  hostile: {
    name: 'Hostile',
    weight: 1,
    hint: 'Won’t join. You can try to scare them off, but if it goes wrong the noise draws more zombies and alerts the horde.',
  },
  neutral: {
    name: 'Neutral',
    weight: 1,
    hint: 'Can be recruited: ask them to join while visiting. You get one try, and the group’s best Charm decides the chance.',
  },
  friendly: {
    name: 'Friendly',
    weight: 1,
    hint: 'Will ask to join your group when you visit.',
  },
} as const satisfies Record<string, NpcAttitudeDef>;

export type NpcAttitudeId = keyof typeof NPC_ATTITUDES;

export const NPC_ATTITUDE_IDS = Object.keys(NPC_ATTITUDES) as NpcAttitudeId[];

/**
 * Other survivors met on a visit. A friendly one offers to join; a neutral
 * one can be asked once: d100 below the group's best Charm × `persuadePer`
 * and they join, otherwise they turn the offer down. A hostile one can be
 * scared off: d100 below the group's best Intimidate × `intimidatePer` and
 * they leave quietly; otherwise they still leave, but the noise draws more
 * zombies (the location's tier goes up one) and alerts the horde.
 */
export const NPC_RULES = {
  persuadeSkill: 'charm',
  persuadePer: 3,
  intimidateSkill: 'intimidate',
  intimidatePer: 3,
} as const;
