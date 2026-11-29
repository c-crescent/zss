import { relationshipTier } from './relationships';

describe('relationshipTier', () => {
  it.each([
    [0, 'Distant'],
    [20, 'Distant'],
    [21, 'Acquaintance'],
    [40, 'Acquaintance'],
    [41, 'Friend'],
    [60, 'Friend'],
    [61, 'Close Friend'],
    [80, 'Close Friend'],
    [81, 'Partners'],
    [100, 'Partners'],
  ])('%i points is %s', (points, name) => {
    expect(relationshipTier(points).name).toBe(name);
  });

  it('handles fractional and out-of-range points', () => {
    expect(relationshipTier(20.5).name).toBe('Acquaintance');
    expect(relationshipTier(-5).name).toBe('Distant');
    expect(relationshipTier(150).name).toBe('Partners');
  });
});
