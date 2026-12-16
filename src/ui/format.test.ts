import { duration, formatKg, roughly, signed, whole, wholeXp } from './format';

describe('formatKg', () => {
  it.each([
    [0, '0 kg'],
    [0.05, '0.05 kg'],
    [0.30000000000000004, '0.3 kg'],
    [12, '12 kg'],
  ])('%d → %s', (kg, text) => {
    expect(formatKg(kg)).toBe(text);
  });
});

describe('signed', () => {
  it('adds a plus sign to positives and a real minus sign to negatives', () => {
    expect(signed(2)).toBe('+2');
    expect(signed(-1)).toBe('−1');
  });
});

describe('duration', () => {
  it.each([
    [0, '0 hours'],
    [1, '6 hours'],
    [3, '18 hours'],
    [4, '1 day'],
    [5, '1 day 6 hours'],
    [10, '2 days 12 hours'],
    [16, '4 days'],
  ])('%i turns is %s', (turnCount, text) => {
    expect(duration(turnCount)).toBe(text);
  });
});

describe('whole numbers on screen', () => {
  it('rounds stats and chances, and rounds experience down', () => {
    expect(whole(15.050000000000054)).toBe(15);
    expect(whole(7.5)).toBe(8);
    expect(wholeXp(99.9)).toBe(99);
  });
});

describe('roughly', () => {
  it.each([
    [3, '18 hours'],
    [7, '1 day 18 hours'],
    [8, '2 days'],
    [10, '2 days'],
    [1343, '335 days'],
  ])('%d turns → %s', (turns, text) => {
    expect(roughly(turns)).toBe(text);
  });
});
