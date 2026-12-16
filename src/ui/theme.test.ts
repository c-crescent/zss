import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The Dead ink look lives in src/index.css (tokens, the self-hosted fonts, the
// buttons, sheets and scrolling lists). jsdom can't draw it, so this guards
// that the pieces stay defined.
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

  it('sets headings in its display face, with a fallback, from fonts served with the game', () => {
    expect(css).toMatch(/--font-display:[^;]*Anton[^;]*sans-serif/s);
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4\s*\{[^}]*font-family:\s*var\(--font-display\)/s);
    const sources = [...css.matchAll(/url\(['"]?([^'")]+)/g)].map((m) => m[1] ?? '');
    const fonts = sources.filter((url) => url.startsWith('/fonts/'));
    expect(fonts.length).toBeGreaterThan(0);
    for (const url of fonts) expect(existsSync(join(process.cwd(), 'public', url))).toBe(true);
    expect(css).not.toMatch(/https?:\/\/(?!www\.w3\.org)/); // nothing fetched from elsewhere
  });

  it('always draws a list’s scrollbar, and never fades the list itself', () => {
    expect(css).toMatch(/\.scroll-view\s*\{[^}]*scrollbar-width:\s*thin/s);
    expect(css).not.toMatch(/\.scroll-view\s*\{[^}]*mask/s);
    expect(css).toMatch(/\.scroll-cue\s*\{[^}]*pointer-events:\s*none/s);
  });

  it('stands still for players who ask for less motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
