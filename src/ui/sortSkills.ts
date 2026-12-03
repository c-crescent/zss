import { ATTRIBUTE_IDS, SKILL_IDS, SKILLS, type SkillId } from '@/content';
import { skillValue, type Human } from '@/sim';

/**
 * Skills in display order:
 *   1. grouped by linked attribute, in the order attributes are listed
 *      (strength, speed, intelligence, ...);
 *   2. within a group, highest value first;
 *   3. ties broken alphabetically by skill name.
 */
export function sortSkills(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>,
): SkillId[] {
  return [...SKILL_IDS].sort(
    (a, b) =>
      ATTRIBUTE_IDS.indexOf(SKILLS[a].attribute) - ATTRIBUTE_IDS.indexOf(SKILLS[b].attribute) ||
      skillValue(human, b) - skillValue(human, a) ||
      SKILLS[a].name.localeCompare(SKILLS[b].name),
  );
}
