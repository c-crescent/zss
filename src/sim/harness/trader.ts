import { BALANCED } from './balanced';
import { makeBot, type BotConfig } from './core';

/**
 * The TRADER style: a workshop with a counter (docs/balance.md). The group
 * goes out for materials, weapons and supplies to turn into goods, builds the
 * Generator and Workshop early, crafts weapons from spare parts, and spends
 * it all at each caravan. The best haggler puts every skill point into Barter
 * and never leaves the base. The walls come from what the caravans bring.
 */
export const TRADER: BotConfig = {
  ...BALANCED,
  name: 'trader',
  plan: [
    { facility: 'well', level: 1 },
    { facility: 'sleepingArea', level: 1 },
    { facility: 'staticDefence', level: 1 },
    { facility: 'generator', level: 1 },
    { facility: 'workshop', level: 1 },
    { facility: 'garden', level: 1 },
    { facility: 'watchtower', level: 1 },
    { facility: 'staticDefence', level: 3 },
    { facility: 'kitchen', level: 1 },
    { facility: 'workshop', level: 2 },
    { facility: 'logistics', level: 1 },
    { facility: 'staticDefence', level: 10 },
  ],
  woodGoal: 30,
  taste: { material: 5, weapon: 4, consumable: 3, medicine: 2, food: 2, vehicle: 3 },
  lootFirst: { weapon: 8, material: 9 },
  specialist: 'barter',
  specialistStaysHome: true,
  craftsToSell: true,
  treat: true,
  watchesPantry: true,
  train: false,
  economy: true,
  engage: true,
  skip: ['train', 'radio'],
};

export const traderBot = makeBot(TRADER);
