/**
 * How wide the panel at `index` is in a grid of `columns`, so the last row is
 * always full: the first panel takes 2x2, and the last few take up the slack.
 */
export function panelSpan(index: number, count: number, columns: number): number {
  const cells = 4 + (count - 1);
  const slack = (columns - (cells % columns)) % columns;
  return index > 0 && index >= count - slack ? 2 : 1;
}
