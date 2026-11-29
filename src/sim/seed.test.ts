import { createRng } from './rng';
import { deriveSeed, generateSeed, normalizeSeed, SEED_ALPHABET } from './seed';

describe('seeds', () => {
  it('generates readable codes like K7M2-QX9D', () => {
    let i = 0;
    const seed = generateSeed(() => (i++ * 0.137) % 1);
    expect(seed).toMatch(new RegExp(`^[${SEED_ALPHABET}]{4}-[${SEED_ALPHABET}]{4}$`));
  });

  it('treats seeds case- and whitespace-insensitively', () => {
    expect(normalizeSeed('  k7m2-qx9d ')).toBe('K7M2-QX9D');
  });

  it('gives different streams different numbers', () => {
    expect(deriveSeed('ABCD-EFGH', 'turns')).not.toBe(deriveSeed('ABCD-EFGH', 'survivors'));
    expect(deriveSeed('ABCD-EFGH', 'turns')).not.toBe(deriveSeed('ABCD-EFGJ', 'turns'));
  });

  // Streams for neighbouring ids (survivors/h1, survivors/h2) must behave as
  // if unrelated, or survivors in the same run end up suspiciously similar.
  it('gives neighbouring streams uncorrelated random numbers', () => {
    const runs = 2000;
    const draws = 8;
    const a: number[][] = Array.from({ length: draws }, () => []);
    const b: number[][] = Array.from({ length: draws }, () => []);
    for (let i = 0; i < runs; i++) {
      const ra = createRng(deriveSeed(`RUN-${i}`, 'survivors/h1'));
      const rb = createRng(deriveSeed(`RUN-${i}`, 'survivors/h2'));
      for (let d = 0; d < draws; d++) {
        a[d]?.push(ra.next());
        b[d]?.push(rb.next());
      }
    }
    for (let d = 0; d < draws; d++) {
      expect(Math.abs(correlation(a[d] ?? [], b[d] ?? []))).toBeLessThan(0.1);
    }
  });

  // If this test fails, deriveSeed() changed and every shared seed now
  // produces a different run. Only update these numbers deliberately.
  it('never changes its output for a known seed', () => {
    expect(deriveSeed('ABCD-EFGH', 'turns')).toBe(3393833143);
    expect(deriveSeed('ZOMBIES', 'survivors')).toBe(1412065484);
  });
});

function correlation(x: number[], y: number[]): number {
  const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  const mx = mean(x);
  const my = mean(y);
  let num = 0;
  let dx = 0;
  let dy = 0;
  x.forEach((xi, i) => {
    const yi = y[i] ?? 0;
    num += (xi - mx) * (yi - my);
    dx += (xi - mx) ** 2;
    dy += (yi - my) ** 2;
  });
  return num / Math.sqrt(dx * dy);
}
