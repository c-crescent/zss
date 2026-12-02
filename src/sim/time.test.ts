import { getClock, isDaytime, TURNS_PER_DAY } from './time';

describe('getClock', () => {
  it.each([
    [0, 1, 'morning'],
    [1, 1, 'afternoon'],
    [2, 1, 'evening'],
    [3, 1, 'night'],
    [4, 2, 'morning'],
    [41, 11, 'afternoon'],
  ] as const)('turn %i is day %i, %s', (turns, day, slot) => {
    expect(getClock(turns)).toMatchObject({ day, slot });
  });

  it('has four turns per day', () => {
    expect(TURNS_PER_DAY).toBe(4);
  });
});

describe('weeks', () => {
  it.each([
    [0, 1, 1],
    [27, 1, 7], // day 7, night
    [28, 2, 1], // day 8, morning
    [56, 3, 1],
  ] as const)('turn %i is week %i, day %i of the week', (turns, week, dayOfWeek) => {
    expect(getClock(turns)).toMatchObject({ week, dayOfWeek });
  });
});

describe('isDaytime', () => {
  it('is the morning and afternoon, every day', () => {
    for (const day of [0, 1, 9]) {
      const t = day * TURNS_PER_DAY;
      expect([t, t + 1, t + 2, t + 3].map(isDaytime)).toEqual([true, true, false, false]);
    }
  });
});
