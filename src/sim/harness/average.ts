import { makeBot, type BotConfig } from './core';

/**
 * The AVERAGE bot: a sensible, unambitious player. Builds the Well first
 * (thirst is the early killer), then the defence and the cheap facilities,
 * sends parties of 3 to the nearest promising locations without scouting, and
 * ignores caravans, cooking, crafting, training and the event schedule.
 */
export const AVERAGE: BotConfig = {
  name: 'average',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'trainingArea', level: 1 },
    { facility: 'kitchen', level: 1 },
    { facility: 'clinic', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'generator', level: 1 },
    { facility: 'staticDefence', level: 3 },
  ],
  woodGoal: 25,
  partySize: 3,
  riskTolerance: 30,
  fightRatio: 0.8,
  homeShare: 1 / 3,
  scout: false,
  avoidTier: 99,
  economy: false,
  train: true,
  persuadeMin: 0,
  planAttacks: false,
  avoidTraits: [],
};

export const averageBot = makeBot(AVERAGE);
