import { produce } from 'immer';
import { itemDef } from '@/content';
import { gameOverBlock } from './gameOver';
import { statMax, takeFromStack, type HumanId } from './humans';
import { addLog } from './log';
import { medicineHealth } from './needs';
import type { GameState } from './state';

/**
 * Using medicine by hand (instant): the player picks a medicine in a
 * survivor's own inventory and they use one, healing the same as when they
 * use it on their own (see lookAfterThemselves in needs.ts): −heals trauma,
 * +medicineHealth(heals, them) health (their Medicine skill adds to it).
 */

/** Why `humanId` can't use the medicine at `stackIndex` of their inventory, or null. */
export function canApplyMedicine(
  state: GameState,
  humanId: HumanId,
  stackIndex: number,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const stack = human.inventory[stackIndex];
  if (!stack) return 'That item is gone.';
  if (itemDef(stack.item).category !== 'medicine') return 'That isn’t medicine.';
  if (human.stats.trauma === 0 && human.stats.health >= statMax(human, 'health')) {
    return `${human.info.firstName} has nothing to heal.`;
  }
  return null;
}

/** Uses one of the medicine at `stackIndex`. Unchanged if not allowed (see canApplyMedicine). */
export function applyMedicine(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canApplyMedicine(state, humanId, stackIndex)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    const stack = human?.inventory[stackIndex];
    if (!human || !stack) return;
    const def = itemDef(stack.item);
    if (def.category !== 'medicine') return;
    human.inventory = takeFromStack(human.inventory, stackIndex, 1).rest;
    const health = medicineHealth(def.heals, human).result;
    const s = human.stats;
    s.trauma = Math.max(0, s.trauma - def.heals);
    s.health = Math.min(statMax(human, 'health'), s.health + health);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${human.info.firstName} used ${def.name} (−${def.heals} trauma, +${health} health).`,
    });
  });
}
