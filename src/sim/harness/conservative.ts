import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The CONSERVATIVE style: homebodies who bet on their walls (docs/balance.md).
 * Living quarters first, then the Watchtower and one level of Static Defence
 * after another, with a Clinic for the hurt. At least half the group stays
 * home; the rest make short trips to places they scouted, leave at the first
 * risk of noise, avoid big hordes and bad traits, only take fights they would
 * win outright, and stay in when the Watchtower shows an attack. They never
 * trade, craft, drive or run a Generator.
 */
export const CONSERVATIVE: BotConfig = {
  ...BALANCED,
  name: 'conservative',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'staticDefence', level: 2 },
    { facility: 'latrine', level: 1 },
    { facility: 'staticDefence', level: 4 },
    { facility: 'garden', level: 2 },
    { facility: 'clinic', level: 1 },
    { facility: 'staticDefence', level: 6 },
    { facility: 'kitchen', level: 1 },
    { facility: 'well', level: 2 },
    { facility: 'staticDefence', level: 10 },
  ],
  woodGoal: 60,
  riskTolerance: 15,
  fightRatio: 1,
  homeShare: 1 / 2,
  maxDistance: 3,
  scout: true,
  avoidTier: 4,
  avoidTraits: ['runners', 'swarmers', 'plague', 'screamers', 'armoured'],
  taste: { material: 5, food: 3, medicine: 3, weapon: 1, consumable: 1 },
  planAttacks: true,
  treat: true,
  watchesPantry: true,
  train: false,
  economy: true,
  engage: true,
  skip: ['trade', 'craft', 'train', 'cars', 'power', 'radio'],
};

export const conservativeBot = makeBot(CONSERVATIVE);
