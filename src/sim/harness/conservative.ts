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
 * repair supplies, trains, and studies skill items. Asks every neutral
 * survivor to join, and builds its living quarters (Sleeping Area, Garden,
 * Latrine) before the defence. It also engages with the rest of
 * the game (`engage`, engage.ts): runs the Generator, drives to its visits,
 * uses repair supplies and skill items from storage and medicine at the base,
 * and takes in whoever answers the radio.
 */
export const CONSERVATIVE: BotConfig = {
  ...BALANCED,
  name: 'conservative',
  plan: [
    // Living quarters first: stress is this style's second killer, and the
    // Sleeping Area, Garden and Latrine are what eases it (docs/balance.md, Feature audit).
    { facility: 'well', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'latrine', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'staticDefence', level: 2 },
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
    { facility: 'kitchen', level: 2 },
    { facility: 'watchtower', level: 2 },
    { facility: 'latrine', level: 2 },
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
  planAttacks: true,
  avoidTraits: ['runners', 'swarmers', 'plague', 'screamers', 'armoured'],
};

export const conservativeBot = makeBot(CONSERVATIVE);
