import { FACILITY_EFFECTS, WEATHER_RULES } from '@/content';
import { facilityLevel, hasElectricity } from './base';
import { withoutSpoiled } from './humans';
import type { GameState } from './state';
import { isWeather } from './weather';

/**
 * Whether base storage is refrigerated: a Kitchen at
 * FACILITY_EFFECTS.kitchen.refrigerationLevel (1) with the power on.
 */
export function isRefrigerated(
  state: Pick<GameState, 'base' | 'weather' | 'turnsElapsed'>,
): boolean {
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
  const cold = isRefrigerated(draft) || isWeather(draft, 'coldSnap'); // a cold snap keeps stored food too
  if (cold) {
    for (const stack of draft.baseInventory) {
      if (stack.expiresAtTurn !== undefined) stack.expiresAtTurn += 1;
    }
  }
  // Heat spoils food sooner (one turn earlier every other turn: 50% faster), except what is kept cold.
  if (isWeather(draft, 'heatWave') && turn % WEATHER_RULES.heatSpoilEveryTurns === 0) {
    const hurry = (stacks: { expiresAtTurn?: number | undefined }[]) => {
      for (const stack of stacks) {
        if (stack.expiresAtTurn !== undefined) stack.expiresAtTurn -= 1;
      }
    };
    if (!cold) hurry(draft.baseInventory);
    for (const human of draft.humans) hurry(human.inventory);
    for (const location of draft.locations) hurry(location.hidden.items);
  }
  for (const human of draft.humans) human.inventory = withoutSpoiled(human.inventory, turn);
  draft.baseInventory = withoutSpoiled(draft.baseInventory, turn);
  for (const location of draft.locations) {
    location.hidden.items = withoutSpoiled(location.hidden.items, turn);
    const npc = location.hidden.npc?.human;
    if (npc) npc.inventory = withoutSpoiled(npc.inventory, turn);
  }
}
