/**
 * The story told in dialogue pop-ups at set points in the game. This file is
 * hand-edited: change the `title` and `paragraphs` of an entry to rewrite it
 * (one string per paragraph). To add a moment, add an entry here and show it
 * with `<StoryDialog story="id" ... />` (`src/ui/components/StoryDialog.tsx`).
 */

export interface StoryDef {
  title: string;
  /** One string per paragraph. */
  paragraphs: readonly string[];
  /** Label of the button that closes the pop-up. */
  button: string;
}

export const STORIES = {
  // Shown when a new run starts, before the survivors and supplies are offered.
  intro: {
    title: 'The end of the world',
    paragraphs: [
      'The sirens stopped on the third day. Nobody came to say why.',
      'By the end of the week the streets were full again. They just weren’t full of people.',
      'You found a place with walls. Now you need someone to stand behind them with you.',
    ],
    button: 'Begin',
  },
} as const satisfies Record<string, StoryDef>;

export type StoryId = keyof typeof STORIES;
