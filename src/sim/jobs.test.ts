import { isFree, sortForJob, takeOffJobs } from './jobs';
import { skillValue, type Human } from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';

const game = newGame('JOBS');
const ids = game.humans.map((h) => h.id);

/** `human` with their Engineering set to a total of `value` (whatever their attribute). */
const withEngineering = (human: Human, value: number): Human => ({
  ...human,
  trainedSkills: {
    ...human.trainedSkills,
    engineering: human.trainedSkills.engineering + (value - skillValue(human, 'engineering')),
  },
});

describe('isFree', () => {
  it('is true for idle survivors at the base, false once they have something to do', () => {
    expect(ids.every((id) => isFree(game, [], id))).toBe(true);
    // Set up for a mission this turn.
    expect(
      isFree(
        game,
        [{ kind: 'scout', locationId: game.locations[0]?.id ?? '', humanIds: ['h1'] }],
        'h1',
      ),
    ).toBe(false);
    // Cooking takes no time, so the cook is still free.
    const cooking = { ...game, base: { ...game.base, cooking: { cookId: 'h2', ingredients: [] } } };
    expect(isFree(cooking, [], 'h2')).toBe(true);
    const training = { ...game, base: { ...game.base, traineeId: 'h3' } };
    expect(isFree(training, [], 'h3')).toBe(false);
  });
});

describe('isFree with rest orders', () => {
  it('is false for a survivor ordered to rest this turn', () => {
    expect(isFree(game, [], 'h1', ['h1'])).toBe(false);
    expect(isFree(game, [], 'h2', ['h1'])).toBe(true);
  });
});

describe('sortForJob', () => {
  it('lists survivors ordered to rest after the free ones, flagged as resting', () => {
    const sorted = sortForJob(game, [], game.humans, undefined, ['h1']);
    expect(sorted.map((c) => c.human.id)).toEqual(['h2', 'h3', 'h1']);
    expect(sorted.map((c) => c.resting)).toEqual([false, false, true]);
    expect(sorted.map((c) => c.free)).toEqual([true, true, false]);
  });

  it('lists free survivors first, keeping the roster order without a skill', () => {
    const busy: GameState = { ...game, base: { ...game.base, traineeId: 'h1' } };
    const sorted = sortForJob(busy, [], busy.humans);
    expect(sorted.map((c) => c.human.id)).toEqual(['h2', 'h3', 'h1']);
    expect(sorted.map((c) => c.free)).toEqual([true, true, false]);
  });

  it('puts the best at the skill first among the free, and the busy ones last whatever their skill', () => {
    const humans = game.humans.map((h, i) => withEngineering(h, [5, 15, 9][i] ?? 1));
    const busy: GameState = {
      ...game,
      humans,
      base: { ...game.base, traineeId: 'h2' },
    };
    const sorted = sortForJob(busy, [], busy.humans, 'engineering');
    // h2 has the best Engineering (15) but is training: last.
    expect(sorted.map((c) => c.human.id)).toEqual(['h3', 'h1', 'h2']);
    expect(sorted.map((c) => c.free)).toEqual([true, true, false]);
  });

  it('sorts busy survivors by skill too, and does not change its input', () => {
    const humans = game.humans.map((h, i) => withEngineering(h, [3, 12, 7][i] ?? 1));
    const orders = [
      {
        kind: 'scout' as const,
        locationId: game.locations[0]?.id ?? '',
        humanIds: ['h1', 'h2', 'h3'],
      },
    ];
    const state = { ...game, humans };
    const before = state.humans.map((h) => h.id);
    expect(sortForJob(state, orders, state.humans, 'engineering').map((c) => c.human.id)).toEqual([
      'h2',
      'h3',
      'h1',
    ]);
    expect(state.humans.map((h) => h.id)).toEqual(before);
  });
});

describe('takeOffJobs', () => {
  it('takes a survivor off building and training, but not cooking', () => {
    const state: GameState = {
      ...game,
      base: {
        ...game.base,
        cooking: { cookId: 'h1', ingredients: ['cannedBeans'] },
        traineeId: 'h2',
        construction: [
          { facility: 'kitchen', toLevel: 1, builderId: 'h3', workDone: 0, spent: {} },
        ],
      },
    };
    expect(takeOffJobs(state, 'h1')).toBe(state); // only cooking: nothing to take them off
    expect(takeOffJobs(state, 'h2').base.traineeId).toBeNull();
    expect(takeOffJobs(state, 'h3').base.construction[0]?.builderId).toBeNull();
    // Only theirs: the others keep their jobs.
    expect(takeOffJobs(state, 'h3').base.traineeId).toBe('h2');
    expect(state.base.traineeId).toBe('h2'); // input untouched
  });

  it('returns the same state for someone with no job', () => {
    expect(takeOffJobs(game, 'h1')).toBe(game);
  });
});
