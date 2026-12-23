import { BALANCED } from './balanced';
import { CONSERVATIVE } from './conservative';
import type { BotConfig } from './core';
import { RECRUITER } from './recruiter';
import { RISKY } from './risky';
import { TRADER } from './trader';

/** Every play style, by the name `npm run balance -- --bot <name>` takes. */
export const STYLES = {
  risky: RISKY,
  balanced: BALANCED,
  conservative: CONSERVATIVE,
  trader: TRADER,
  recruiter: RECRUITER,
} as const satisfies Record<string, BotConfig>;

export type StyleId = keyof typeof STYLES;
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
