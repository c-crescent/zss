import { SURVIVAL_RULES } from '@/content';
import { statMax, type Human } from './humans';

/**
 * Stamina gains. Kept apart from needs.ts so eating (eat.ts) can restore
 * stamina too without a circular import.
 */

/**
 * Adds stamina, up to the cap. Any time a gain would go over the cap, the
 * extra eases SURVIVAL_RULES.stressWhenStaminaOverflows stress instead
 * (not for resting, which never eases stress: pass `easeStress` false).
 * Use this for every stamina gain.
 */
export function gainStamina(human: Human, amount: number, easeStress = true): void {
  const max = statMax(human, 'stamina');
  const s = human.stats;
  if (easeStress && s.stamina + amount > max) {
    s.stress = Math.max(0, s.stress - SURVIVAL_RULES.stressWhenStaminaOverflows);
  }
  s.stamina = Math.min(max, s.stamina + amount);
}
