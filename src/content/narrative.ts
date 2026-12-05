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
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
      'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
    ],
    button: 'Begin',
  },
} as const satisfies Record<string, StoryDef>;

export type StoryId = keyof typeof STORIES;
