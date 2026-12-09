import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The CONSERVATIVE style: the careful ceiling of the play-style band
 * (docs/balance.md). Builds the Watchtower early and plans around the
 * attacks it shows (nobody goes out before one, parties head home in time),
 * scouts and avoids sites with Many or more zombies and horde traits it
 * shuns, loots carefully, keeps half the group home, builds a deeper base
 * (Workshop, Dining Area, higher Static Defence, then the Latrine, a
 * refrigerated Kitchen and a radio tower) and works the economy:
 * trades surplus for Wood and gear at caravans, cooks, crafts weapons and
 * repair supplies, trains, and studies skill items. Asks a neutral survivor
 * to join only when the odds are at least half (a failed ask makes the site
 * worse); a friendly one is always taken. It also engages with the rest of
 * the game (`engage`, engage.ts): runs the Generator, drives to its visits,
 * uses repair supplies and skill items from storage and medicine at the base,
 * and takes in whoever answers the radio.
 */
export const CONSERVATIVE: BotConfig = {
  ...BALANCED,
  name: 'conservative',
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
    // The rest of the base: what the Generator's power and the spare space are for.
    { facility: 'latrine', level: 1 },
    { facility: 'kitchen', level: 2 },
    { facility: 'watchtower', level: 2 },
    { facility: 'latrine', level: 2 },
    { facility: 'parkingArea', level: 1 },
    { facility: 'logistics', level: 1 },
  ],
  woodGoal: 60,
  riskTolerance: 20,
  fightRatio: 0.95,
  homeShare: 1 / 2,
  scout: true,
  avoidTier: 4,
  economy: true,
  engage: true,
  persuadeMin: 50,
  planAttacks: true,
  avoidTraits: ['runners', 'swarmers', 'plague', 'screamers', 'armoured'],
};

export const conservativeBot = makeBot(CONSERVATIVE);
