import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The post-apocalyptic look lives in src/index.css (tokens, the heading face,
// the grain and vignette, the worn and taped panel edges). jsdom can't draw
// it, so this guards that the pieces stay defined.
const source = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
/** Without comments, so notes about fonts don't count as using them. */
const css = source.replace(/\/\*[\s\S]*?\*\//g, '');

describe('theme', () => {
  it('has a blood-red token for threats, next to the readable danger red', () => {
    expect(css).toMatch(/--color-blood:\s*#[0-9a-f]{6}/i);
    expect(css).toMatch(/--color-danger:\s*#[0-9a-f]{6}/i);
  });

  it('has a toxic-green token for infection, apart from the calm success green', () => {
    expect(css).toMatch(/--color-infection:\s*#[0-9a-f]{6}/i);
    expect(css).toMatch(/--color-success:\s*#[0-9a-f]{6}/i);
    expect(css.match(/--color-infection:\s*(#[0-9a-f]{6})/i)?.[1]).not.toBe(
      css.match(/--color-success:\s*(#[0-9a-f]{6})/i)?.[1],
    );
  });

  it('sets headings in a condensed display stack that needs no download', () => {
    expect(css).toMatch(/--font-display:[^;]*Bahnschrift[^;]*Arial Narrow[^;]*sans-serif/s);
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4\s*\{[^}]*font-family:\s*var\(--font-display\)/s);
    expect(css).not.toMatch(/@font-face|fonts\.googleapis|@import url/); // nothing fetched from elsewhere
  });

  it('lays a faint grain and vignette over the page without blocking clicks', () => {
    expect(css).toMatch(/body::before,\s*body::after\s*\{[^}]*pointer-events:\s*none/s);
    expect(css).toMatch(/body::before\s*\{[^}]*opacity:\s*0\.0\d/s);
    expect(css).toMatch(/radial-gradient/);
    expect(css).toMatch(/@media \(prefers-contrast: more\)[^}]*body::before/s);
  });

  it('defines the worn and taped panel edges', () => {
    expect(css).toMatch(/@utility worn\s*\{/);
    expect(css).toMatch(/@utility taped\s*\{/);
  });
});
