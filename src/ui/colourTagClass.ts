import type { ColourTagId } from '@/content';

/**
 * The text-colour class for each colour tag (tokens `--color-tag-*` in
 * src/index.css). Written out in full so Tailwind can find them.
 */
export const TAG_TEXT: Record<ColourTagId, string> = {
  red: 'text-tag-red',
  coral: 'text-tag-coral',
  orange: 'text-tag-orange',
  amber: 'text-tag-amber',
  yellow: 'text-tag-yellow',
  lime: 'text-tag-lime',
  green: 'text-tag-green',
  emerald: 'text-tag-emerald',
  teal: 'text-tag-teal',
  cyan: 'text-tag-cyan',
  sky: 'text-tag-sky',
  blue: 'text-tag-blue',
  indigo: 'text-tag-indigo',
  violet: 'text-tag-violet',
  purple: 'text-tag-purple',
  magenta: 'text-tag-magenta',
  pink: 'text-tag-pink',
  rose: 'text-tag-rose',
  brown: 'text-tag-brown',
  silver: 'text-tag-silver',
};
