import { AVERAGE } from './average';
import { makeBot, type BotConfig } from './core';

/**
 * The SKILLED bot: the average routine plus what a good player does. It
 * builds the Watchtower early and plans around the attacks it shows (nobody
 * goes out before one, parties head home in time), scouts and avoids sites
 * with Many or more zombies, loots more carefully, keeps half the group
 * home, builds a deeper base (Workshop, Dining Area, higher Static Defence),
 * and works the economy: trades surplus for Wood and gear at caravans,
 * cooks, crafts weapons and repair supplies, trains, and studies skill items.
 */
export const SKILLED: BotConfig = {
  ...AVERAGE,
  name: 'skilled',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'staticDefence', level: 2 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'trainingArea', level: 1 },
    { facility: 'staticDefence', level: 3 },
    { facility: 'kitchen', level: 1 },
    { facility: 'staticDefence', level: 4 },
    { facility: 'workshop', level: 1 },
    { facility: 'staticDefence', level: 5 },
    { facility: 'clinic', level: 1 },
    { facility: 'staticDefence', level: 6 },
    { facility: 'diningArea', level: 1 },
    { facility: 'sleepingArea', level: 2 },
    { facility: 'staticDefence', level: 8 },
    { facility: 'workshop', level: 2 },
    { facility: 'diningArea', level: 2 },
    { facility: 'generator', level: 2 },
    { facility: 'staticDefence', level: 10 },
  ],
  woodGoal: 60,
  riskTolerance: 20,
  fightRatio: 0.95,
  homeShare: 1 / 2,
  scout: true,
  avoidTier: 4,
  economy: true,
  train: true,
  persuadeMin: 0,
  planAttacks: true,
  avoidTraits: ['runners', 'swarmers', 'plague', 'screamers', 'armoured'],
};

export const skilledBot = makeBot(SKILLED);
