import { produce } from 'immer';
import { itemDef } from '@/content';
import { gameOverBlock } from './gameOver';
import { isUsableWeapon, unequipped, type HumanId } from './humans';
import type { GameState } from './state';

/**
 * Equipping a weapon by hand (instant): the player picks a weapon in a
 * survivor's inventory and they fight with that one from now on. Allowed
 * anywhere, even mid-fight; see humans/weapons.ts for the rules.
 */

/** Why `humanId` can't equip the stack at `stackIndex`, or null. */
export function canEquipWeapon(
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
  if (itemDef(stack.item).category !== 'weapon') return 'That isn’t a weapon.';
  if (!isUsableWeapon(stack)) return 'It’s broken.';
  if (stack.equipped) return 'Already equipped.';
  return null;
}

/** Equips the weapon at `stackIndex` (unequipping any other). Unchanged if not allowed. */
export function equipWeapon(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canEquipWeapon(state, humanId, stackIndex)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    human.inventory = human.inventory.map((s, i) =>
      i === stackIndex ? { ...s, equipped: true as const } : s.equipped ? unequipped(s) : s,
    );
  });
}
