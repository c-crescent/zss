import { FACILITY_EFFECTS } from '@/content';
import { facilityLevel, hasElectricity } from './base';
import { withoutSpoiled } from './humans';
import type { GameState } from './state';

/**
 * Whether base storage is refrigerated: a Kitchen at
 * FACILITY_EFFECTS.kitchen.refrigerationLevel (2) with the power on.
 */
export function isRefrigerated(state: Pick<GameState, 'base'>): boolean {
  return (
    facilityLevel(state, 'kitchen') >= FACILITY_EFFECTS.kitchen.refrigerationLevel &&
    hasElectricity(state)
  );
}

/**
 * Turn phase, run after the clock advances: food whose expiry turn has come
 * is thrown away, from survivors, the base, locations and other survivors
 * found at locations. While base storage is refrigerated its food doesn't
 * spoil: every spoil-by turn there is pushed back by the turn that passed,
 * so the time it has left stays put (and runs on again once the power or
 * the fridge is gone).
 */
export function spoilFood(draft: GameState): void {
  const turn = draft.turnsElapsed;
  if (isRefrigerated(draft)) {
    for (const stack of draft.baseInventory) {
      if (stack.expiresAtTurn !== undefined) stack.expiresAtTurn += 1;
    }
  }
  for (const human of draft.humans) human.inventory = withoutSpoiled(human.inventory, turn);
  draft.baseInventory = withoutSpoiled(draft.baseInventory, turn);
  for (const location of draft.locations) {
    location.hidden.items = withoutSpoiled(location.hidden.items, turn);
    const npc = location.hidden.npc?.human;
    if (npc) npc.inventory = withoutSpoiled(npc.inventory, turn);
  }
}
