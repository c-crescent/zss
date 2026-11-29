import type { SkillId } from '../humans';

/**
 * WEAPON TYPES
 *
 * Every weapon is one of these. `skill` is the survivor skill used when
 * fighting with it (see src/content/humans/skills.ts).
 */

export interface WeaponTypeDef {
  name: string;
  skill: SkillId;
}

export const WEAPON_TYPES = {
  melee: { name: 'Melee', skill: 'meleeWeapons' },
  ranged: { name: 'Ranged', skill: 'rangedWeapons' },
  firearm: { name: 'Firearm', skill: 'firearms' },
} as const satisfies Record<string, WeaponTypeDef>;

export type WeaponTypeId = keyof typeof WEAPON_TYPES;

export const WEAPON_TYPE_IDS = Object.keys(WEAPON_TYPES) as WeaponTypeId[];
