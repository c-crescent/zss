import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The RISKY style: the greedy floor of the play-style band (docs/balance.md).
 * Loots until the horde is half-alerted, takes fights at 60% of the threat,
 * sends four as far as the map goes, keeps barely anyone home, packs light,
 * builds the bare minimum and never plans ahead. Should be lost mostly in
 * weeks 2 to 4.
 */
export const RISKY: BotConfig = {
  ...BALANCED,
  name: 'risky',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'kitchen', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'staticDefence', level: 2 },
  ],
  woodGoal: 15,
  partySize: 4,
  riskTolerance: 50,
  fightRatio: 0.6,
  homeShare: 1 / 4,
  maxDistance: 5,
  provisions: { drinks: 2, food: 1, medicine: 0 },
  train: false,
};

export const riskyBot = makeBot(RISKY);
