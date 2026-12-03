import { GRIEF_RULES, type GriefFelt } from '@/content';
import {
  maxStress,
  maxTrauma,
  relationshipTier,
  traitMod,
  type Human,
  type HumanId,
} from './humans';
import type { GameState } from './state';

/**
 * Grief (docs/humans.md): when a survivor is lost, everyone who was close to
 * them (by their own feelings towards them) takes trauma and stress, by
 * relationship tier. Those at the same place feel all of it; those elsewhere
 * GRIEF_RULES.awayShare of it, rounded down.
 *
 * It is applied when the survivor is removed (removeSurvivor), after that
 * turn's deaths are settled: anyone it pushes to their stress or trauma
 * limit dies at the next death check, a turn later, never in a chain the
 * same turn (removeDead finds everyone dead before removing anyone).
 */

/** How grief is measured: tier name → what it costs. */
export type GriefTable = Readonly<Record<string, GriefFelt>>;

/** Where a survivor is, for "at the same place": their mission's group, or the base. */
export const placeOf = (state: Pick<GameState, 'missions'>, id: string) =>
  state.missions.find((m) => m.humanIds.includes(id))?.id ?? 'base';

/** One survivor's grief for a loss. */
export interface Grief {
  id: HumanId;
  name: string;
  trauma: number;
  stress: number;
  /** True if they were at the same place. */
  present: boolean;
}

/** Who would grieve for `lost`, and how much (only those who feel something). */
export function griefFor(
  state: Pick<GameState, 'humans' | 'missions'>,
  lost: Human,
  table: GriefTable = GRIEF_RULES.loss,
): Grief[] {
  const where = placeOf(state, lost.id);
  const out: Grief[] = [];
  for (const other of state.humans) {
    if (other.id === lost.id) continue;
    const felt = table[relationshipTier(other.info.relationships[lost.id] ?? 0).name];
    if (!felt) continue;
    const present = placeOf(state, other.id) === where;
    const share = present ? 1 : GRIEF_RULES.awayShare;
    // Thick-Skinned, Sentimental, Loner: how hard this survivor takes a loss.
    const hardness = Math.max(0, 100 + traitMod(other, 'griefPercent')) / 100;
    const trauma = Math.floor(felt.trauma * share * hardness);
    const stress = Math.floor(felt.stress * share * hardness);
    if (trauma > 0 || stress > 0) {
      out.push({ id: other.id, name: other.info.firstName, trauma, stress, present });
    }
  }
  return out;
}

/** Applies grief for `lost` (call before they're removed: it reads relationships to them). */
export function grieve(draft: GameState, lost: Human, table: GriefTable = GRIEF_RULES.loss): void {
  for (const g of griefFor(draft, lost, table)) {
    const other = draft.humans.find((h) => h.id === g.id);
    if (!other) continue;
    other.stats.trauma = Math.min(maxTrauma(other), other.stats.trauma + g.trauma);
    other.stats.stress = Math.min(maxStress(other), other.stats.stress + g.stress);
  }
}
