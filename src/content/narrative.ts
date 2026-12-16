/**
 * The story told in dialogue pop-ups at set points in the game. This file is
 * hand-edited: change the `title` and `paragraphs` of an entry to rewrite it
 * (one string per paragraph). To add a moment on a set day, add an entry here
 * and a line in `MILESTONES` below. For any other moment, show the entry with
 * `<StoryDialog story="id" ... />` (`src/ui/components/StoryDialog.tsx`).
 *
 * The page has room for exactly three paragraphs of about 100 characters each:
 * longer ones cover each other on a small phone.
 *
 * A milestone shows whatever state the run is in: don't write about things that
 * may not have happened (a horde, a death), or that need more than one survivor.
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

  // The milestones: one every ten days, at dawn. They follow one thread, the
  // promise that the road north opens on day 50.
  day10: {
    title: 'The leaflets',
    paragraphs: [
      'A plane came over at dawn, low and slow. It was the first engine you had heard in the sky since the sirens.',
      'It dropped paper. Hundreds of sheets, all printed with the same two lines.',
      'HOLD WHERE YOU ARE. THE ROAD NORTH OPENS ON DAY FIFTY.',
    ],
    button: 'Hold',
  },
  day20: {
    title: 'Other readers',
    paragraphs: [
      'There was a leaflet nailed to the gate this morning. It wasn’t one of yours.',
      'Under the printed words somebody had written a question in pencil: how many of you are there?',
      'Fifty days is a long time to wait without walls. You have walls, and now people know it.',
    ],
    button: 'Keep watch',
  },
  day30: {
    title: 'No more planes',
    paragraphs: [
      'No plane has come since the first one. You still look up when the wind sounds like an engine.',
      'The dead are easier to see. They drift in from the south a few at a time, and they don’t drift away again.',
      'Twenty days left, if the paper told the truth.',
    ],
    button: 'Count the days',
  },
  day40: {
    title: 'Lights to the north',
    paragraphs: [
      'Before dawn there were lights on the northern hills. Two, then six, then a line of them, moving slowly.',
      'Gunfire carried down on the wind until the sun came up. Someone is clearing the road.',
      'Every dead thing for miles heard it too.',
    ],
    button: 'Ten more days',
  },
  day50: {
    title: 'The road north',
    paragraphs: [
      'The trucks came at dawn, as promised. Eleven of them, engines running, mud up to the doors.',
      'A woman with a clipboard wrote down how many you were, then looked at your walls for a while.',
      '“There are seats,” she said. “Or you could stay. People are going to need somewhere on this road.”',
    ],
    button: 'Answer her',
  },
} as const satisfies Record<string, StoryDef>;

export type StoryId = keyof typeof STORIES;

/** Story told at dawn on a set day of the run, if anyone is alive to see it. In day order. */
export const MILESTONES = [
  { day: 10, story: 'day10' },
  { day: 20, story: 'day20' },
  { day: 30, story: 'day30' },
  { day: 40, story: 'day40' },
  { day: 50, story: 'day50' },
] as const satisfies readonly { day: number; story: StoryId }[];

export type MilestoneStoryId = (typeof MILESTONES)[number]['story'];

/** Being alive at dawn on this day wins the run (it can be played on). Must be a milestone's day. */
export const WIN_DAY = 50;
