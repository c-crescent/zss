import type { ReactNode } from 'react';

/**
 * A steady number from 0 to 1 for decoration (which way a zombie leans), the
 * same every time it's drawn. Nothing to do with the game's random streams.
 */
export function scatter(n: number): number {
  const x = Math.sin(n * 57.3) * 43758.5;
  return x - Math.floor(x);
}

/** `count` things in a row. */
export const times = (count: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => draw(i));
