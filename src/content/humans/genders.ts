import type { NamePool } from './names';

/**
 * GENDERS
 *
 * `weight` is how common each gender is among generated survivors, relative
 * to the others (weights don't need to add up to 100).
 * `namePools` lists which first-name lists in names.ts a survivor of this
 * gender draws from.
 */

export interface GenderDef {
  name: string;
  weight: number;
  namePools: readonly NamePool[];
}

export const GENDERS = {
  male: { name: 'Male', weight: 48, namePools: ['male', 'unisex'] },
  female: { name: 'Female', weight: 48, namePools: ['female', 'unisex'] },
  nonbinary: { name: 'Non-binary', weight: 4, namePools: ['male', 'female', 'unisex'] },
} as const satisfies Record<string, GenderDef>;

export type GenderId = keyof typeof GENDERS;

export const GENDER_IDS = Object.keys(GENDERS) as GenderId[];
