import { newGame } from './newGame';

describe('newGame', () => {
  it('creates an identical run for the same seed', () => {
    expect(newGame('K7M2-QX9D')).toEqual(newGame('K7M2-QX9D'));
  });

  it('ignores case and surrounding spaces in the seed', () => {
    expect(newGame(' k7m2-qx9d ')).toEqual(newGame('K7M2-QX9D'));
  });

  it('accepts any text as a seed', () => {
    expect(newGame('zombies').seed).toBe('ZOMBIES');
  });

  it('creates a different run for a different seed', () => {
    expect(newGame('K7M2-QX9D').humans).not.toEqual(newGame('K7M2-QX9E').humans);
  });
});
