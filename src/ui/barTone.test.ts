import { barTone, loadTone } from './barTone';

describe('barTone', () => {
  it.each([
    [100, 'ok'],
    [51, 'ok'],
    [50, 'warn'],
    [21, 'warn'],
    [20, 'danger'],
    [0, 'danger'],
  ] as const)('%i/100 is %s', (value, tone) => {
    expect(barTone(value, 100)).toBe(tone);
  });

  it('works with any maximum', () => {
    expect(barTone(40, 80)).toBe('warn');
    expect(barTone(16, 80)).toBe('danger');
  });
});

describe('loadTone', () => {
  it.each([
    [0, 'ok'],
    [79, 'ok'],
    [80, 'warn'],
    [100, 'warn'],
    [101, 'danger'],
  ] as const)('%d of 100 kg is %s', (value, tone) => {
    expect(loadTone(value, 100)).toBe(tone);
  });
});
