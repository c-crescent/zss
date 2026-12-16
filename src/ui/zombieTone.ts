import type { ZombieTierId } from '@/content';

/**
 * The text colour of a horde size (zombie density), the same wherever it is
 * shown: the location card and the location panel. Written out in full so
 * Tailwind can find the classes.
 */
export const ZOMBIE_TONE: Record<ZombieTierId, string> = {
  none: 'text-success',
  few: 'text-ink',
  moderate: 'text-warn',
  many: 'text-warn',
  excessive: 'text-danger',
  overwhelming: 'text-danger',
};
