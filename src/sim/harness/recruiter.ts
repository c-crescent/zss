import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The RECRUITER style: strength in numbers (docs/balance.md). Scouts look for
 * signs of other survivors and pairs go to meet them, led by whoever has the
 * most Charm; the base plan heads for the radio tower and for what a crowd
 * needs (food, beds, showers, a Dining Area) before walls. Story events are
 * answered with a gift, and the group trains and patches each other up. They
 * don't trade or craft.
 */
export const RECRUITER: BotConfig = {
  ...BALANCED,
  name: 'recruiter',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'well', level: 2 },
    { facility: 'generator', level: 1 },
    { facility: 'watchtower', level: 2 },
    { facility: 'latrine', level: 1 },
    { facility: 'garden', level: 2 },
    { facility: 'diningArea', level: 1 },
    { facility: 'kitchen', level: 1 },
    { facility: 'staticDefence', level: 2 },
    { facility: 'diningArea', level: 2 },
    { facility: 'garden', level: 3 },
    { facility: 'trainingArea', level: 1 },
    { facility: 'staticDefence', level: 10 },
  ],
  partySize: 2,
  parties: 2,
  scout: true,
  avoidTier: 4,
  taste: { food: 4, medicine: 3, consumable: 3 },
  seeksSurvivors: true,
  specialist: 'charm',
  storyStyle: 'give',
  treat: true,
  watchesPantry: true,
  economy: true,
  engage: true,
  skip: ['trade', 'craft'],
};

export const recruiterBot = makeBot(RECRUITER);
