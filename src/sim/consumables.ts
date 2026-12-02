import { produce } from 'immer';
import { HUMAN_RULES, SKILLS, itemDef, type ItemId, type SkillId } from '@/content';
import { gameOverBlock } from './gameOver';
import { MAX_TRAINED_RANKS, skillValue, takeFromStack, type HumanId } from './humans';
import { addLog } from './log';
import type { GameState } from './state';

/**
 * Skill items (instant): consumables with `teaches` (a Cookbook, a First Aid
 * Manual…). Clicking one in a survivor's own inventory uses it up and adds 1
 * trained point to that skill. Refused once the skill can't go higher
 * (MAX_TRAINED_RANKS trained points, or the skill maximum).
 */

/** The skill an item teaches, or null if it isn't a skill item. */
export function skillTaught(item: ItemId): SkillId | null {
  const def = itemDef(item);
  return def.category === 'consumable' && def.teaches ? def.teaches : null;
}

/** Why `humanId` can't use the skill item at `stackIndex` of their inventory, or null. */
export function canApplySkillItem(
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
  const skill = skillTaught(stack.item);
  if (!skill) return 'That doesn’t teach anything.';
  if (
    human.trainedSkills[skill] >= MAX_TRAINED_RANKS ||
    skillValue(human, skill) >= HUMAN_RULES.skills.max
  ) {
    return `${human.info.firstName}’s ${SKILLS[skill].name} can’t go any higher.`;
  }
  return null;
}

/** Uses one skill item: +1 to its skill. Unchanged if not allowed (see canApplySkillItem). */
export function applySkillItem(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canApplySkillItem(state, humanId, stackIndex)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    const stack = human?.inventory[stackIndex];
    const skill = stack && skillTaught(stack.item);
    if (!human || !stack || !skill) return;
    const { name } = itemDef(stack.item);
    human.inventory = takeFromStack(human.inventory, stackIndex, 1).rest;
    human.trainedSkills[skill] += 1;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${human.info.firstName} studied the ${name}: +1 ${SKILLS[skill].name} (now ${skillValue(human, skill)}).`,
    });
  });
}
