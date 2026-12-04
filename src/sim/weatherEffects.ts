import { WEATHER_RULES } from '@/content';
import { hasElectricity } from './base';
import { effectiveLuck, statMax } from './humans';
import { addLog } from './log';
import { whereabouts } from './missions';
import { createRng } from './rng';
import { deriveSeed, STREAMS } from './seed';
import type { GameState } from './state';
import { isWeather } from './weather';

/**
 * What the weather does to the base and to survivors, where that needs more
 * than the shared numbers in weather.ts (numbers in WEATHER_RULES). Kept
 * apart from weather.ts because it reads the base (power), which reads the
 * weather.
 */

/** A cold snap, and the base without electricity: the hard case. */
export function unpoweredCold(
  state: Pick<GameState, 'weather' | 'turnsElapsed' | 'base'>,
): boolean {
  return isWeather(state, 'coldSnap') && !hasElectricity(state);
}

/** A survivor's chance of being struck by lightning this turn: lower with Luck, never under the minimum. */
export function lightningChance(luck: number): number {
  const r = WEATHER_RULES;
  return Math.max(r.lightningMinChance, r.lightningChance - luck * r.lightningLuckReduction);
}

/**
 * Turn phase, after applyNeeds: in a storm, lightning may strike each
 * survivor who is away from the base (own roll per survivor from the
 * `weather/lightning/turn<n>/<id>` stream). A strike takes health (never
 * below 1) and adds trauma. Logged.
 */
export function lightningStrikes(draft: GameState): void {
  if (!isWeather(draft, 'storm')) return;
  const r = WEATHER_RULES;
  for (const human of draft.humans) {
    if (whereabouts(draft, [], human.id).type === 'base') continue;
    const rng = createRng(
      deriveSeed(draft.seed, `${STREAMS.weather}/lightning/turn${draft.turnsElapsed}/${human.id}`),
    );
    if (!rng.chance(lightningChance(effectiveLuck(human)))) continue;
    const s = human.stats;
    const lost = Math.min(r.lightningDamage, Math.max(0, s.health - 1));
    s.health -= lost;
    s.trauma = Math.min(statMax(human, 'trauma'), s.trauma + r.lightningTrauma);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: `Lightning struck ${human.info.firstName}: −${lost} health, +${r.lightningTrauma} trauma.`,
    });
  }
}
