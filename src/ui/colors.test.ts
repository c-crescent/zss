import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// All UI colours must come from the design tokens in src/index.css, so the
// dark palette stays consistent and readable. This catches Tailwind's stock
// colours (text-white, bg-black/60, bg-blue-500, ...) and raw hex values
// slipping into components.

const UI_DIR = join(process.cwd(), 'src/ui');
const PALETTE =
  'white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d+';
const STOCK_COLOUR = new RegExp(
  `\\b(?:bg|text|border|fill|stroke|ring|shadow|outline|divide|placeholder|from|via|to|accent|caret|decoration)-(?:${PALETTE})\\b`,
  'g',
);
const RAW_HEX = /#[0-9a-fA-F]{3,8}\b/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('UI colours', () => {
  // One test for the whole folder (listing offenders by file), not one per file.
  it('uses only design-token colours', () => {
    const offenders = sourceFiles(UI_DIR).flatMap((file) => {
      const src = readFileSync(file, 'utf8');
      const bad = [...(src.match(STOCK_COLOUR) ?? []), ...(src.match(RAW_HEX) ?? [])];
      return bad.length ? [`${relative(process.cwd(), file)}: ${bad.join(', ')}`] : [];
    });
    expect(offenders).toEqual([]);
  });
});
