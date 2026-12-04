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
    hint: 'Won’t join. You can try to scare them off (harder the higher their level), but if it goes wrong they attack. Beat them and they drop what they carry.',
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
 * one can be asked once: d100 below the group's best Charm and they join,
 * otherwise they turn the offer down. A hostile one can be scared off: d100
 * below the group's best Intimidate (less for a higher-level survivor) and
 * they leave quietly; otherwise they attack, and the group must fight them
 * off or flee. Beating them makes them drop their loot.
 */
export const NPC_RULES = {
  persuadeSkill: 'charm',
  /**
   * When persuading a neutral survivor works, the group member whose Charm
   * was used (the best in the group; the first of them on a tie) and the new
   * member each gain this many relationship points towards the other, on top
   * of their starting ones (up to the relationship maximum).
   */
  persuadeRelationshipBonus: 20,
  /**
   * Everyone else in the visiting group, and the new member, gain this many
   * towards each other when anyone joins (a neutral survivor persuaded, or a
   * friendly one accepting: then it goes to everyone in the group).
   */
  partyRelationshipBonus: 5,
  intimidateSkill: 'intimidate',
  /**
   * A hostile survivor is harder to scare off the higher their level: the
   * group's chance is divided by 1 + this × (their level − 1) (level 1: no
   * change, level 5 at 0.25: halved).
   */
  intimidateLevelPenalty: 0.25,
  /**
   * When a scare goes wrong the hostile survivor attacks instead: their
   * fight score times this is the threat the group faces (a horde's is
   * tier × 50), and beating it makes them drop everything they carry.
   */
  hostileThreatMultiplier: 2,
  /**
   * Attacking a hostile survivor on purpose (instead of trying to scare them
   * off) costs everyone in the visiting group this much stress and trauma.
   */
  attackStress: 1,
  attackTrauma: 1,
} as const;
