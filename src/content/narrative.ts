import type { StoryEventId } from './storyEvents';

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
  /** Label of the button that closes the pop-up. Missing on the winning story, which is answered instead (ENDINGS). */
  button?: string;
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

/**
 * THE ENDINGS
 *
 * The two answers to the winning story. Both win the run; `seats` also ends it.
 * `text` is shown on the victory screen, followed by a line from each thread
 * of story events the run followed (ENDING_THREADS).
 */
export const ENDINGS = {
  seats: {
    label: 'Take the seats',
    /** Under the label: what it does to the run. */
    detail: 'Won, and the run ends',
    title: 'You took the seats',
    text: 'You left the gate open behind you, in case somebody needed it. Nobody looked back until the first bend, and then everybody did.',
  },
  stay: {
    label: 'Stay',
    detail: 'Won, and the run goes on',
    title: 'You stayed',
    text: 'She left you a crate, a radio and a number to call, and painted a small white circle on the gate. It means: somebody lives here.',
  },
} as const satisfies Record<string, { label: string; detail: string; title: string; text: string }>;

export type EndingId = keyof typeof ENDINGS;
export const ENDING_IDS = Object.keys(ENDINGS) as EndingId[];

/** A line on the victory screen for how one story event (storyEvents.ts) was answered. */
export interface EndingLine {
  event: StoryEventId;
  /** The choices it is for, by id. A gamble counts only if it worked, or with `failed` only if it didn't. */
  answers: readonly string[];
  failed?: true;
  seats: string;
  stay: string;
}

/**
 * Per thread of story events, its lines: the first that fits is shown, so put
 * the latest event first. A thread the run never met says nothing.
 */
export const ENDING_THREADS: Readonly<Record<string, readonly EndingLine[]>> = {
  radio: [
    {
      event: 'favour',
      answers: ['fuel', 'mend'],
      seats:
        'There was a man in the second truck reading the passenger list aloud. You knew the voice before you saw him.',
      stay: 'That night the man on the short wave read your names last. Still there, he said. Still there.',
    },
    {
      event: 'favour',
      answers: ['mend'],
      failed: true,
      seats: 'The driver kept the radio on for company. There was only the hiss.',
      stay: 'You still switch the old radio on at dawn. There is only the hiss.',
    },
    {
      event: 'favour',
      answers: ['refuse'],
      seats: 'The driver kept the radio on for company. There was only the hiss.',
      stay: 'You still switch the old radio on at dawn. There is only the hiss.',
    },
    {
      event: 'shortWave',
      answers: ['answer', 'listen'],
      seats: 'Somebody asked who you’d like told that you were alive. You gave them a frequency.',
      stay: 'You gave the woman a frequency, and asked her to tell him you were staying.',
    },
  ],
  readers: [
    {
      event: 'pencil',
      answers: ['truth'],
      seats: 'Your number was already on her clipboard. Somebody had put a small tick beside it.',
      stay: 'She crossed your number off her list, and wrote it on another one headed: open.',
    },
    {
      event: 'pencil',
      answers: ['bigger'],
      seats:
        'Her clipboard had you down as a great many more people. She counted the seats, and said nothing.',
      stay: 'Her clipboard had you down as a great many more people. She left food for all of them.',
    },
    {
      event: 'pencil',
      answers: ['bigger'],
      failed: true,
      seats: 'Her clipboard had your number crossed out, and the right one written under it.',
      stay: 'Her clipboard had your number crossed out, and the right one written under it.',
    },
  ],
  couple: [
    {
      event: 'boyWalks',
      answers: ['eat'],
      seats:
        'The couple had kept seats for you. The boy had put his toy car on one, so nobody would take it.',
      stay: 'The boy waved from the last truck until the bend. There was a toy car on the gatepost.',
    },
    {
      event: 'sickChild',
      answers: ['give', 'look'],
      seats:
        'The couple were in the last truck. The boy was asleep across both of them, breathing easily.',
      stay: 'The couple waved from the last truck. The boy was asleep, or he would have too.',
    },
    {
      event: 'sickChild',
      answers: ['send'],
      seats:
        'There was a couple in the last truck who looked at you, and then looked at the floor.',
      stay: 'There was a couple in the last truck. They didn’t wave, and you didn’t either.',
    },
  ],
};
