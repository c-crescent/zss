import { newGame } from './newGame';
import { getClock } from './time';
import { resolveTurn } from './turn';

const advance = (turns: number, seed = 'TEST-1') => {
  let s = newGame(seed);
  for (let i = 0; i < turns; i++) s = resolveTurn(s);
  return s;
};

describe('resolveTurn', () => {
  it('starts on day 1, morning', () => {
    expect(getClock(newGame('TEST-1').turnsElapsed)).toMatchObject({ day: 1, slot: 'morning' });
  });

  it('advances one time slot per turn', () => {
    expect(getClock(advance(1).turnsElapsed)).toMatchObject({ day: 1, slot: 'afternoon' });
  });

  it('rolls over to the next morning after night', () => {
    expect(getClock(advance(4).turnsElapsed)).toMatchObject({ day: 2, slot: 'morning' });
  });

  it('does not mutate the input state', () => {
    const before = newGame('TEST-1');
    const snapshot = structuredClone(before);
    resolveTurn(before);
    expect(before).toEqual(snapshot);
  });

  it('is deterministic for the same seed', () => {
    expect(advance(50, 'TEST-123')).toEqual(advance(50, 'TEST-123'));
  });
});
