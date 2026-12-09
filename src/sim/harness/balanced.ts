import { makeBot, type BotConfig } from './core';

/**
 * The BALANCED style: the reference player the balance targets are measured
 * on (docs/balance.md). A sensible, unambitious routine: builds the Well
 * first (thirst is the early killer), then the defence and the cheap
 * facilities, sends parties of 3 to nearby promising locations without
 * scouting, and ignores caravans, cooking, crafting and the event schedule.
 */
export const BALANCED: BotConfig = {
  name: 'balanced',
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
  maxDistance: 4,
  provisions: { drinks: 3, food: 3, medicine: 1 },
  scout: false,
  avoidTier: 99,
  economy: false,
  train: true,
  engage: false,
  persuadeMin: 0,
  planAttacks: false,
  avoidTraits: [],
};

export const balancedBot = makeBot(BALANCED);
