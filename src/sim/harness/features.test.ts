import { CONSERVATIVE } from './conservative';
import { makeBot } from './core';
import type { BotFeature } from './features';
import { playTurns } from './run';

/** Plays `turns` turns of one seed with the Conservative bot, counting each step that fired. */
function play(skip: BotFeature[], turns = 40): { used: Map<BotFeature, number> } {
  const used = new Map<BotFeature, number>();
  const bot = makeBot({
    ...CONSERVATIVE,
    skip,
    onUse: (f) => used.set(f, (used.get(f) ?? 0) + 1),
  });
  for (const game of playTurns('FEATURES-1', bot, { maxTurns: turns })) void game;
  return { used };
}

describe('bot feature switches', () => {
  it('reports the steps that changed the game', () => {
    const { used } = play([]);
    expect(used.get('topUp')).toBeGreaterThan(0);
    expect(used.get('provision')).toBeGreaterThan(0);
  });

  it('skips a step that is switched off, and never reports it', () => {
    const { used } = play(['topUp', 'provision']);
    expect(used.has('topUp')).toBe(false);
    expect(used.has('provision')).toBe(false);
  });

  it('plays the same run with no switches as the plain bot', () => {
    const plain = [...playTurns('FEATURES-1', makeBot(CONSERVATIVE), { maxTurns: 40 })].at(-1);
    const counted = [
      ...playTurns('FEATURES-1', makeBot({ ...CONSERVATIVE, onUse: () => {} }), { maxTurns: 40 }),
    ].at(-1);
    expect(counted).toEqual(plain);
  });
});
