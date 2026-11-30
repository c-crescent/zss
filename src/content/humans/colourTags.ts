/**
 * COLOUR TAGS
 *
 * Colours the player can give a survivor to tell them apart at a glance (a
 * chevron next to their name). Purely cosmetic and opt-in: every survivor
 * starts untagged. The colours themselves are theme tokens (`--color-tag-*`
 * in src/index.css); this file only lists the ids, in picker order, and
 * their names.
 */
export interface ColourTagDef {
  name: string;
}

export const COLOUR_TAGS = {
  red: { name: 'Red' },
  coral: { name: 'Coral' },
  orange: { name: 'Orange' },
  amber: { name: 'Amber' },
  yellow: { name: 'Yellow' },
  lime: { name: 'Lime' },
  green: { name: 'Green' },
  emerald: { name: 'Emerald' },
  teal: { name: 'Teal' },
  cyan: { name: 'Cyan' },
  sky: { name: 'Sky' },
  blue: { name: 'Blue' },
  indigo: { name: 'Indigo' },
  violet: { name: 'Violet' },
  purple: { name: 'Purple' },
  magenta: { name: 'Magenta' },
  pink: { name: 'Pink' },
  rose: { name: 'Rose' },
  brown: { name: 'Brown' },
  silver: { name: 'Silver' },
} as const satisfies Record<string, ColourTagDef>;

export type ColourTagId = keyof typeof COLOUR_TAGS;
export const COLOUR_TAG_IDS = Object.keys(COLOUR_TAGS) as ColourTagId[];
