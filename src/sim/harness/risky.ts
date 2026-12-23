import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The RISKY style: raiders who live off other people's shelves, the floor of
 * the play-style band (docs/balance.md). Everyone but one goes out, in cars
 * when there are any, as far as the map goes and to the big guarded caches,
 * for weapons, medicine and vehicles before food. They loot until the horde
 * is half-alerted, fight at 60% of its threat, attack hostile survivors for
 * their gear, cut out bites on the spot and take the gambles in story events.
 * Home is a Well, beds and a low wall. They never trade, cook, craft, train
 * or run a Generator.
 */
export const RISKY: BotConfig = {
  ...BALANCED,
  name: 'risky',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'staticDefence', level: 2 },
  ],
  woodGoal: 15,
  partySize: 4,
  minParty: 1,
  parties: 2,
  riskTolerance: 50,
  fightRatio: 0.6,
  homeShare: 0,
  maxDistance: 5,
  distanceWeight: 0.1,
  fitAt: 0.45,
  provisions: { drinks: 2, food: 1, medicine: 1 },
  taste: { weapon: 5, medicine: 4, vehicle: 4, food: 3, consumable: 2, material: 1 },
  cacheAppeal: 15,
  lootFirst: { vehicle: 11, weapon: 9 },
  attacksHostiles: true,
  storyStyle: 'gamble',
  treat: true,
  watchesPantry: true,
  train: false,
  economy: true,
  engage: true,
  skip: ['trade', 'cook', 'craft', 'train', 'power', 'radio', 'heal'],
};

export const riskyBot = makeBot(RISKY);
