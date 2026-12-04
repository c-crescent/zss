import {
  HORDE_TRAITS,
  HORDE_TRAIT_IDS,
  HORDE_TRAIT_RULES,
  type HordeTraitId,
  type WeatherId,
  type ZombieTierId,
} from '@/content';
import type { Rng } from '../rng';
import type { GameState } from '../state';

/**
 * What sets a horde apart (HORDE_TRAITS, src/content/locations/hordeTraits.ts).
 * A `Foe` is what the fight and sneak formulas need to know about the dead
 * they face: its traits, and the weather (some traits care).
 */
export interface Foe {
  traits: readonly HordeTraitId[];
  weather: WeatherId | null;
  /** True for an attack on the base, which some traits treat differently. */
  base?: boolean;
}

export const hasTrait = (foe: Foe | undefined, trait: HordeTraitId): boolean =>
  foe?.traits.includes(trait) ?? false;

/** A location's horde traits (none for a location with no zombies, or an older save). */
export const traitsOf = (location: {
  hidden: { zombies: ZombieTierId; traits?: readonly HordeTraitId[] | undefined };
}): readonly HordeTraitId[] =>
  location.hidden.zombies === 'none' ? [] : (location.hidden.traits ?? []);

/** The foe at a location, in the weather there is now. */
export function foeAt(
  state: Pick<GameState, 'weather'>,
  location: Parameters<typeof traitsOf>[0],
): Foe {
  return { traits: traitsOf(location), weather: state.weather.current?.kind ?? null };
}

/**
 * The foe in an encounter: a hostile survivor has no horde traits, so only
 * the weather counts; otherwise the location's horde (`foeAt`).
 */
export function encounterFoe(
  state: Pick<GameState, 'weather'>,
  location: Parameters<typeof traitsOf>[0],
  encounter?: { hostile?: boolean | undefined },
): Foe {
  return encounter?.hostile
    ? { traits: [], weather: state.weather.current?.kind ?? null }
    : foeAt(state, location);
}

/**
 * Rolls a horde's traits from its own stream: none, or one, or two. `chance`
 * is the chance of any (by tier at a location, `base` for an attack); the
 * second comes with HORDE_TRAIT_RULES.second. Siege is only for the base.
 */
export function rollHordeTraits(rng: Rng, chance: number, base: boolean): HordeTraitId[] {
  const pool = HORDE_TRAIT_IDS.filter((id) => base || HORDE_TRAITS[id].where === 'any');
  const weight = (id: HordeTraitId) => HORDE_TRAITS[id].weight;
  const out: HordeTraitId[] = [];
  if (!rng.chance(chance)) return out;
  const first = rng.pickWeighted(pool, weight);
  out.push(first);
  if (rng.chance(HORDE_TRAIT_RULES.second)) {
    out.push(
      rng.pickWeighted(
        pool.filter((id) => id !== first),
        weight,
      ),
    );
  }
  return out;
}

/** The chance a horde of this size has a trait (0 for none). */
export const traitChanceFor = (zombies: ZombieTierId): number =>
  zombies === 'none' ? 0 : HORDE_TRAIT_RULES.chance[zombies];

/** "Runners, armoured" style text for logs. */
export const traitNames = (traits: readonly HordeTraitId[]): string =>
  traits.map((t) => HORDE_TRAITS[t].name.toLowerCase()).join(' and ');
