import type { SkillId } from '../humans';

/**
 * WEAPON TYPES
 *
 * Every weapon is one of these. `skill` is the survivor skill used when
 * fighting with it (see src/content/humans/skills.ts). `valuePerPoint` sets
 * trade prices: a weapon is worth about damage × durability × this, so
 * firearms cost most per point (loud, but ammo is scarce) and melee least.
 */

export interface WeaponTypeDef {
  name: string;
  skill: SkillId;
  /** Trade value per point of damage × durability (see weapons.ts). */
  valuePerPoint: number;
}

export const WEAPON_TYPES = {
  melee: { name: 'Melee', skill: 'meleeWeapons', valuePerPoint: 0.025 },
  ranged: { name: 'Ranged', skill: 'rangedWeapons', valuePerPoint: 0.06 },
  firearm: { name: 'Firearm', skill: 'firearms', valuePerPoint: 0.1 },
} as const satisfies Record<string, WeaponTypeDef>;

export type WeaponTypeId = keyof typeof WEAPON_TYPES;

export const WEAPON_TYPE_IDS = Object.keys(WEAPON_TYPES) as WeaponTypeId[];
