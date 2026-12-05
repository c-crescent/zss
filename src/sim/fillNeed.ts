import { produce } from 'immer';
import { gameOverBlock } from './gameOver';
import { foodRestores } from './base/facilityEffects';
import { itemDef } from '@/content';
import { statMax, type Human, type HumanId, type InventoryStack } from './humans';
import { whereabouts } from './missions';
import { eatWhile, hasFoodFor, hasMedicineFor, healWhile, medicineEffect } from './needs';
import type { GameState } from './state';

/**
 * Eating or drinking until full, in one click (instant): a survivor eats
 * for hunger, or drinks for thirst, one item at a time until that stat is
 * full or nothing that helps is left. Their own food first, then the base's
 * if they're at the base. To waste as little as possible:
 *   - for thirst, drinks come before food that also fills hunger (salad
 *     vegetables); for hunger, food comes before drinks;
 *   - items that fit in what's missing come first, soonest-to-spoil first
 *     (as when they eat on their own, see eatWhile in needs.ts); once every
 *     item would overshoot, the smallest goes first;
 *   - after the first item, they stop rather than open one when more than
 *     half of it would be lost to the cap (so they may end a few points short).
 * Health works the same way with healing medicine (what each heals comes from
 * medicineEffect: Medicine skill, Clinic), from their own items and the base's.
 */

/** Health is "filled" with medicine, by the same rule as food: waste as little as possible. */
export type FillableNeed = 'hunger' | 'thirst' | 'health';

/** Why `humanId` can't fill `need` now, or null if they can. */
export function canFillNeed(state: GameState, humanId: HumanId, need: FillableNeed): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const name = human.info.firstName;
  if (human.stats[need] >= statMax(human, need)) {
    if (need === 'health') return `${name} isn’t hurt.`;
    return need === 'hunger' ? `${name} isn’t hungry.` : `${name} isn’t thirsty.`;
  }
  if (need === 'health') {
    return hasMedicineFor(state, human) ? null : `${name} has no medicine.`;
  }
  if (!hasFoodFor(state, human, need)) {
    return need === 'hunger' ? `${name} has nothing to eat.` : `${name} has nothing to drink.`;
  }
  return null;
}

/** Eats, drinks or uses medicine until `need` is full or the food runs out. Unchanged if not allowed (see canFillNeed). */
export function fillNeed(state: GameState, humanId: HumanId, need: FillableNeed): GameState {
  if (canFillNeed(state, humanId, need)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    const max = statMax(human, need);
    if (need === 'health') return healFully(draft, human, max);
    const atBase = whereabouts(draft, [], human.id).type === 'base';
    const gain = (stack: InventoryStack) => {
      const def = itemDef(stack.item);
      return def.category === 'food' ? foodRestores(draft, atBase, def.restores, human)[need] : 0;
    };
    // Drinks for thirst, food for hunger.
    const suits = (stack: InventoryStack) => {
      const def = itemDef(stack.item);
      return def.category === 'food' && (need === 'thirst') === (def.drink === true);
    };
    const gap = () => max - human.stats[need];
    let picks = 0; // keepGoing runs once before each pick
    eatWhile(
      draft,
      human,
      need,
      () => {
        picks++;
        return human.stats[need] < max;
      },
      {
        fits: (stack) => picks === 1 || gain(stack) - gap() <= gain(stack) / 2,
        order: (a, b) => {
          const byKind = Number(suits(b)) - Number(suits(a));
          if (byKind) return byKind;
          const aFits = gain(a) <= gap();
          const bFits = gain(b) <= gap();
          if (aFits !== bFits) return aFits ? -1 : 1;
          // Neither fits: the smallest wastes least. Both fit: usual order.
          return aFits ? 0 : gain(a) - gain(b);
        },
      },
    );
  });
}

/** Uses medicine until health is full, wasting as little as possible (same rules as food). */
function healFully(draft: GameState, human: Human, max: number): void {
  const gain = (stack: InventoryStack) => {
    const def = itemDef(stack.item);
    return def.category === 'medicine' ? medicineEffect(draft, human, def.heals).health : 0;
  };
  const gap = () => max - human.stats.health;
  let picks = 0; // keepGoing runs once before each pick
  healWhile(
    draft,
    human,
    () => {
      picks++;
      return human.stats.health < max;
    },
    {
      fits: (stack) => gain(stack) > 0 && (picks === 1 || gain(stack) - gap() <= gain(stack) / 2),
      order: (a, b) => {
        const aFits = gain(a) <= gap();
        const bFits = gain(b) <= gap();
        if (aFits !== bFits) return aFits ? -1 : 1;
        // Neither fits: the smallest wastes least. Both fit: usual order.
        return aFits ? 0 : gain(a) - gain(b);
      },
    },
  );
}

/** The needs "Restore all" fills, in this order (medicine first, then food and drink). */
const RESTORE_ORDER: readonly FillableNeed[] = ['health', 'hunger', 'thirst'];

/**
 * Why "Restore all" can't do anything for `humanId`, or null if it can fill at
 * least one need. When it can't, the reasons for each need are joined.
 */
export function canRestoreAll(state: GameState, humanId: HumanId): string | null {
  const reasons: string[] = [];
  for (const need of RESTORE_ORDER) {
    const reason = canFillNeed(state, humanId, need);
    if (!reason) return null;
    reasons.push(reason);
  }
  return reasons.join(' ');
}

/**
 * Fills health, hunger and thirst one after another, each exactly as its own
 * click would (see fillNeed); a need that can't be filled is skipped. Unchanged
 * if none can (see canRestoreAll).
 */
export function restoreAll(state: GameState, humanId: HumanId): GameState {
  let next = state;
  for (const need of RESTORE_ORDER) {
    if (!canFillNeed(next, humanId, need)) next = fillNeed(next, humanId, need);
  }
  return next;
}
