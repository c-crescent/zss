import { produce } from 'immer';
import { HUMAN_RULES, PROGRESSION_RULES, SKILL_IDS, SKILLS, type SkillId } from '@/content';
import type { GameState } from '../state';
import { experienceToNextLevel, MAX_TRAINED_RANKS, skillValue } from './formulas';
import type { Human, HumanId } from './human';
import { gameOverBlock } from '../gameOver';
import { traitMod } from './traits';

/**
 * Experience, levels and skill points (numbers in PROGRESSION_RULES).
 */

/**
 * Adds experience and levels the survivor up as many times as it pays for:
 * each level uses experienceToNextLevel() (any extra carries over) and gives
 * PROGRESSION_RULES.skillPointsPerLevel skill points. Mutates the human (use
 * on an Immer draft). Returns how many levels were gained.
 */
export function gainExperience(human: Human, amount: number): number {
  const s = human.stats;
  s.experience += amount * (1 + traitMod(human, 'xpPercent') / 100); // Quick and Slow Learner
  let levels = 0;
  while (s.experience >= experienceToNextLevel(s.level)) {
    s.experience -= experienceToNextLevel(s.level);
    s.level += 1;
    s.skillPoints += PROGRESSION_RULES.skillPointsPerLevel + traitMod(human, 'skillPoints'); // Photographic Memory
    levels++;
  }
  return levels;
}

/** Skill points to put into skills: how many ranks to add to each. */
export type SkillAllocation = Partial<Record<SkillId, number>>;

/** How many more trained ranks a skill can take before hitting a limit. */
export function roomInSkill(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>,
  skill: SkillId,
): number {
  const byRanks = MAX_TRAINED_RANKS - human.trainedSkills[skill];
  // Traits don't use up room: their bonus goes on top of the maximum.
  const byValue = HUMAN_RULES.skills.max - skillValue({ ...human, traits: [] }, skill);
  return Math.max(0, Math.min(byRanks, byValue));
}

/** Why an allocation can't be spent, or null if it can. */
export function canSpendSkillPoints(
  state: Pick<GameState, 'humans' | 'story'>,
  humanId: HumanId,
  allocation: SkillAllocation,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const entries = Object.entries(allocation) as [SkillId, number][];
  let total = 0;
  for (const [skill, points] of entries) {
    if (!SKILL_IDS.includes(skill)) return 'Unknown skill.';
    if (!Number.isInteger(points) || points < 0) return 'Points must be whole numbers.';
    if (points > roomInSkill(human, skill)) return `${SKILLS[skill].name} can't go any higher.`;
    total += points;
  }
  if (total === 0) return 'Choose at least one skill.';
  if (total > human.stats.skillPoints) {
    return `${human.info.firstName} only has ${human.stats.skillPoints} points to spend.`;
  }
  return null;
}

/** Spends skill points on skills (1 point = 1 trained rank). Instant. Unchanged if not allowed. */
export function spendSkillPoints(
  state: GameState,
  humanId: HumanId,
  allocation: SkillAllocation,
): GameState {
  if (canSpendSkillPoints(state, humanId, allocation)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    for (const [skill, points] of Object.entries(allocation) as [SkillId, number][]) {
      human.trainedSkills[skill] += points;
      human.stats.skillPoints -= points;
    }
  });
}
