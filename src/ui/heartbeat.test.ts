import { newGame } from '@/sim';
import { heartRate, heartTrace } from './heartbeat';

const [human] = newGame('HEART').humans;
if (!human) throw new Error('no survivor');
const calm = { ...human, stats: { ...human.stats, stress: 0, health: 100 } };
const idle = { fighting: false, resting: false };

describe('heartbeat', () => {
  it('slows at rest and quickens with stress, a bad wound, a bite and a fight', () => {
    const rate = heartRate(calm, idle);
    expect(heartRate(calm, { fighting: false, resting: true })).toBeLessThan(rate);
    expect(heartRate(calm, { fighting: true, resting: false })).toBeGreaterThan(rate);
    expect(heartRate({ ...calm, stats: { ...calm.stats, stress: 3 } }, idle)).toBeGreaterThan(rate);
    expect(heartRate({ ...calm, stats: { ...calm.stats, health: 30 } }, idle)).toBeGreaterThan(
      rate,
    );
    const bitten = {
      ...calm,
      infection: { bittenAtTurn: 0 } as NonNullable<typeof calm.infection>,
    };
    expect(heartRate(bitten, idle)).toBeGreaterThan(rate);
  });

  it('draws a trace that repeats past the edge, with fewer, uneven beats when infected', () => {
    const even = heartTrace(60, false);
    const sick = heartTrace(60, true);
    expect(even.span).toBe(150); // one beat
    expect(sick.span).toBe(even.span * 4); // the stumble is four beats long
    expect(even.path).toMatch(/^M-10 50L/);
    expect(even.path).not.toMatch(/NaN|undefined/);
  });
});
