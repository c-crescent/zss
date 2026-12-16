import type { Human } from '@/sim';

/**
 * A survivor's heartbeat, drawn on the board and on their own page. It's only
 * a picture of how they're doing (no rule reads it): stress, a bite, being
 * badly hurt and fighting quicken it; resting slows it. An infected heart
 * also stumbles.
 */

export type HeartState = 'fighting' | 'infected' | 'resting' | 'steady';

/** Beats a minute. */
export function heartRate(human: Human, state: { fighting: boolean; resting: boolean }): number {
  const base = state.fighting ? 96 : state.resting ? 50 : 64;
  return (
    base +
    Math.round(human.stats.stress) * 9 +
    (human.infection ? 22 : 0) +
    (human.stats.health < 50 ? 8 : 0)
  );
}

/** How wide the drawing is, in its own units; the beats repeat past its end so it can slide. */
const WIDTH = 1200;

/** An infected heart skips: the height of each of four beats, and how late it comes. */
const STUMBLE = [
  { height: 0.8, late: 0 },
  { height: 0.36, late: 9 },
  { height: 0.96, late: -6 },
  { height: 0.2, late: 6 },
];
const EVEN = [{ height: 1, late: 0 }];

/**
 * The trace as an SVG path, 100 units tall about y = 50, and how far it has to
 * slide before it repeats.
 */
export function heartTrace(bpm: number, stumbles: boolean): { path: string; span: number } {
  const beat = Math.round(9000 / bpm);
  const pattern = stumbles ? STUMBLE : EVEN;
  const span = beat * pattern.length;
  const r = (n: number) => Math.round(n * 10) / 10;
  let path = 'M-10 50';
  let x = 0;
  while (x < WIDTH + span) {
    for (const { height: h, late } of pattern) {
      const at = x + late;
      path +=
        `L${r(at + beat * 0.16)} 50q${r(beat * 0.06)} ${r(-9 * h)} ${r(beat * 0.12)} 0` +
        `L${r(at + beat * 0.36)} 50l${r(beat * 0.03)} ${r(6 * h)}l${r(beat * 0.04)} ${r(-42 * h)}` +
        `l${r(beat * 0.05)} ${r(56 * h)}l${r(beat * 0.04)} ${r(-20 * h)}` +
        `L${r(at + beat * 0.62)} 50q${r(beat * 0.08)} ${r(-14 * h)} ${r(beat * 0.16)} 0`;
      x += beat;
    }
  }
  return { path, span };
}
