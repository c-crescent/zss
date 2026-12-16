import { panelSpan } from './panelSpan';

describe('panelSpan', () => {
  it.each([2, 4, 5])('fills every row of %d columns, however many places there are', (columns) => {
    for (let count = columns * 2; count <= 30; count++) {
      // The first panel is 2x2; the rest are one row tall.
      let cells = 4;
      for (let i = 1; i < count; i++) cells += panelSpan(i, count, columns);
      expect(cells % columns).toBe(0);
    }
  });

  it('never widens the large panel', () => {
    expect(panelSpan(0, 10, 5)).toBe(1);
  });
});
