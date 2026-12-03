import { EVENT_RULES, ITEMS } from '@/content';
import { GAME_OVER_REASON } from '../gameOver';
import { addItem, countItem, equippedWeapon, type Human, type InventoryStack } from '../humans';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { eventsBetween } from './schedule';
import { barterDiscount, canTrade, trade, tradeTotals, type TradeOffer } from './trade';

/**
 * Prices used below: pistol $264, crowbar $45, first aid manual $15, painkillers $10,
 * first aid kit $40, canned beans $3.
 */

/** `h` with a Barter skill of exactly `value` (Mental + trained points). */
const withBarter = (h: Human, value: number): Human => ({
  ...h,
  attributes: { ...h.attributes, mental: Math.min(value, 1) },
  trainedSkills: { ...h.trainedSkills, barter: value - Math.min(value, 1) },
});

/**
 * A caravan selling `stock`, a base holding `base`, and survivors carrying
 * their kit. Everyone's Barter is 1 (0.5% off), which rounds away on the
 * small sums below, so these tests see list prices.
 */
function market(stock: InventoryStack[], base: InventoryStack[] = []): GameState {
  const game = newGame('TRADE-UNIT');
  return {
    ...game,
    humans: game.humans.map((h) => withBarter(h, 1)),
    baseInventory: base,
    caravan: { arrivedAtTurn: 0, leavesAtTurn: 12, stock },
  };
}
const human = (g: GameState, id: string): Human => {
  const h = g.humans.find((x) => x.id === id);
  if (!h) throw new Error(`no ${id}`);
  return h;
};
const withInventory = (g: GameState, id: string, inventory: InventoryStack[]): GameState => ({
  ...g,
  humans: g.humans.map((h) => (h.id === id ? { ...h, inventory } : h)),
});

describe('tradeTotals', () => {
  it('values each side by item value × quantity, ignoring lines that point at nothing', () => {
    const g = market(
      addItem(addItem([], 'painkillers', 5), 'firstAidManual', 2),
      addItem([], 'crowbar', 3),
    );
    const offer: TradeOffer = {
      buy: [
        { index: 0, quantity: 2 }, // rope $20
        { index: 1, quantity: 1 }, // flashlight $15
        { index: 9, quantity: 4 }, // nothing there
      ],
      pay: [
        { from: 'base', index: 0, quantity: 2 }, // crowbar $90
        { from: 'nobody', index: 0, quantity: 1 }, // not a survivor
      ],
    };
    expect(tradeTotals(g, offer)).toEqual({ listed: 35, buy: 35, pay: 90 });
  });
});

describe('bartering', () => {
  const offer: TradeOffer = { buy: [{ index: 0, quantity: 1 }], pay: [] };
  /** A $250 caravan sale (a pistol), with h2's Barter set to `skill`. */
  const haggling = (skill: number, away: string[] = []): GameState => {
    const g = market(addItem([], 'pistol'));
    return {
      ...g,
      humans: g.humans.map((h) => (h.id === 'h2' ? withBarter(h, skill) : h)),
      missions: away.length
        ? [
            {
              id: 'm1',
              kind: 'scout',
              locationId: g.locations[0]?.id ?? '',
              humanIds: away,
              startedAtTurn: 0,
            },
          ]
        : [],
    };
  };

  it('takes 0.5% off the asking price per point of the best Barter at the base', () => {
    const g = haggling(40);
    const discount = barterDiscount(g);
    expect(discount?.barterer.id).toBe('h2');
    expect(discount?.skill).toBe(40);
    expect(discount?.percent).toBe(20);
    expect(EVENT_RULES.caravan.barterDiscountPerPoint).toBe(0.005);
    expect(tradeTotals(g, offer)).toEqual({ listed: 264, buy: 211, pay: 0 });
    expect(tradeTotals(haggling(25), offer).buy).toBe(231); // 264 × 0.875
    expect(tradeTotals(haggling(33), offer).buy).toBe(220); // 264 × 0.835 = 220.4
  });

  it('counts survivors at the base even when busy, but not those away', () => {
    const building = haggling(40);
    const busy = {
      ...building,
      base: { ...building.base, cooking: { cookId: 'h2', ingredients: ['cannedBeans' as const] } },
    };
    expect(barterDiscount(busy)?.barterer.id).toBe('h2');
    const away = haggling(40, ['h2']);
    expect(barterDiscount(away)?.skill).toBe(1);
    expect(barterDiscount(haggling(40, ['h1', 'h2', 'h3']))).toBeNull();
  });

  it('lets a cheaper payment through, and logs the haggling', () => {
    const g = withInventory(haggling(40), 'h1', addItem([], 'firstAidKit', 6)); // $240
    const pay = { ...offer, pay: [{ from: 'h1', index: 0, quantity: 6 }] };
    expect(tradeTotals(haggling(1), pay).buy).toBe(263);
    expect(canTrade(g, pay)).toBeNull();
    const next = trade(g, pay);
    expect(countItem(next.baseInventory, 'pistol')).toBe(1);
    expect(next.log.at(-1)?.message).toMatch(
      /\$240 of goods for \$211 \(.+ haggled it down from \$264\)/,
    );
  });
});

describe('canTrade', () => {
  it('accepts an exactly even trade, and overpaying', () => {
    // 5 rope ($50) for 5 rope? No: 1 first aid kit ($40) for 4 rope ($40), then 5 ($50).
    const g = market(addItem([], 'firstAidKit', 1), addItem([], 'painkillers', 5));
    const buy = [{ index: 0, quantity: 1 }];
    expect(canTrade(g, { buy, pay: [{ from: 'base', index: 0, quantity: 4 }] })).toBeNull();
    expect(canTrade(g, { buy, pay: [{ from: 'base', index: 0, quantity: 5 }] })).toBeNull();
    expect(canTrade(g, { buy, pay: [{ from: 'base', index: 0, quantity: 3 }] })).toBe(
      "Not enough: the caravan wants $40 in goods, and you're offering $30.",
    );
  });

  it('refuses buying more than the caravan has, or a fraction', () => {
    const g = market(addItem([], 'painkillers', 2), addItem([], 'crowbar', 10));
    const pay = [{ from: 'base' as const, index: 0, quantity: 10 }];
    expect(canTrade(g, { buy: [{ index: 0, quantity: 3 }], pay })).toMatch(
      /doesn’t have that many/,
    );
    expect(canTrade(g, { buy: [{ index: 0, quantity: 1.5 }], pay })).toMatch(
      /doesn’t have that many/,
    );
    expect(canTrade(g, { buy: [{ index: 5, quantity: 1 }], pay })).toMatch(
      /doesn’t have that many/,
    );
  });

  it('refuses paying with more than there is, a fraction, or a stack that isn’t there', () => {
    const g = market(addItem([], 'painkillers', 1), addItem([], 'crowbar', 2));
    const buy = [{ index: 0, quantity: 1 }];
    for (const pay of [
      [{ from: 'base', index: 0, quantity: 3 }],
      [{ from: 'base', index: 0, quantity: 0.5 }],
      [{ from: 'base', index: 4, quantity: 1 }],
      [{ from: 'nobody', index: 0, quantity: 1 }],
    ]) {
      expect(canTrade(g, { buy, pay })).toMatch(/only pay with what’s at the base/);
    }
  });

  it('refuses listing the same stack twice, on either side', () => {
    const g = market(addItem([], 'painkillers', 4), addItem([], 'crowbar', 10));
    const pay = [{ from: 'base' as const, index: 0, quantity: 10 }];
    const twiceBuy = {
      buy: [
        { index: 0, quantity: 1 },
        { index: 0, quantity: 1 },
      ],
      pay,
    };
    expect(canTrade(g, twiceBuy)).toMatch(/only be listed once/);
    const twicePay = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [
        { from: 'base', index: 0, quantity: 1 },
        { from: 'base', index: 0, quantity: 1 },
      ],
    };
    expect(canTrade(g, twicePay)).toMatch(/only be listed once/);
  });

  it('ignores lines of quantity 0, so buying only zeros is buying nothing', () => {
    const g = market(addItem([], 'painkillers', 4), addItem([], 'crowbar', 1));
    expect(canTrade(g, { buy: [{ index: 0, quantity: 0 }], pay: [] })).toMatch(/Choose something/);
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [
        { from: 'base', index: 0, quantity: 1 },
        { from: 'base', index: 7, quantity: 0 }, // nothing there, but 0 of it
      ],
    };
    expect(canTrade(g, offer)).toBeNull();
  });

  it('is refused once the run is over', () => {
    const g = { ...market(addItem([], 'painkillers', 1), addItem([], 'crowbar', 1)), humans: [] };
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'base', index: 0, quantity: 1 }],
    };
    expect(canTrade(g, offer)).toBe(GAME_OVER_REASON);
    expect(trade(g, offer)).toBe(g);
  });

  // canTrade and trade skip lines with quantity 0 or less, so tradeTotals
  // must too: otherwise a negative line would take money off the price.
  it('does not let a negative buy line lower the price', () => {
    const g = market(addItem(addItem([], 'pistol', 1), 'painkillers', 99), []);
    const offer: TradeOffer = {
      buy: [
        { index: 0, quantity: 1 }, // pistol $250
        { index: 1, quantity: -25 }, // −$250
      ],
      pay: [],
    };
    expect(canTrade(g, offer)).not.toBeNull();
  });
});

describe('trade', () => {
  it('moves several bought lines to the base; the caravan leaves with the payment', () => {
    const stock = addItem(
      addItem(addItem([], 'painkillers', 5), 'firstAidManual', 3),
      'cannedBeans',
      10,
      0,
    );
    const base = addItem(addItem([], 'projectiles', 4), 'firstAidKit', 2);
    const g = market(stock, base);
    const offer: TradeOffer = {
      buy: [
        { index: 2, quantity: 10 }, // beans $30
        { index: 0, quantity: 5 }, // rope $50
        { index: 1, quantity: 1 }, // flashlight $15
      ],
      pay: [
        { from: 'base', index: 0, quantity: 3 }, // batteries $18
        { from: 'base', index: 1, quantity: 2 }, // first aid kits $80
      ],
    };
    expect(tradeTotals(g, offer)).toEqual({ listed: 95, buy: 95, pay: 98 });
    const next = trade(g, offer);
    expect(next).not.toBe(g);
    expect(countItem(next.baseInventory, 'painkillers')).toBe(5);
    expect(countItem(next.baseInventory, 'firstAidManual')).toBe(1);
    expect(countItem(next.baseInventory, 'cannedBeans')).toBe(10);
    expect(countItem(next.baseInventory, 'projectiles')).toBe(1);
    expect(countItem(next.baseInventory, 'firstAidKit')).toBe(0);
    // One deal per visit: the caravan has gone.
    expect(next.caravan).toBeNull();
    // Bought food keeps its expiry.
    expect(next.baseInventory.find((s) => s.item === 'cannedBeans')?.expiresAtTurn).toBe(
      stock.find((s) => s.item === 'cannedBeans')?.expiresAtTurn,
    );
    expect(next.log.at(-1)).toMatchObject({
      tone: 'success',
      message:
        'Traded with the caravan: $98 of goods for $95. Deal done: the caravan packed up and moved on.',
    });
    // The original is untouched.
    expect(g.baseInventory).toEqual(base);
    expect(g.caravan?.stock).toEqual(stock);
  });

  it('takes exactly what was bought and paid, nothing more', () => {
    const g = market(addItem([], 'painkillers', 6), addItem([], 'projectiles', 15));
    const offer: TradeOffer = {
      buy: [{ index: 0, quantity: 6 }], // $60
      pay: [{ from: 'base', index: 0, quantity: 12 }], // $72
    };
    const next = trade(g, offer);
    expect(next).not.toBe(g);
    expect(countItem(next.baseInventory, 'painkillers')).toBe(6);
    expect(countItem(next.baseInventory, 'projectiles')).toBe(3);
  });

  it('allows only one deal per caravan, so goods paid can’t be bought back at a discount', () => {
    // Barter 100 (50% off): before, paying $100 for $200 and buying the
    // payment back for $50 left $150 of profit, over and over.
    const m = market(addItem([], 'pistol', 1), addItem([], 'firstAidKit', 4)); // $250 pistol, $160 kits
    const g = { ...m, humans: m.humans.map((h) => (h.id === 'h2' ? withBarter(h, 100) : h)) };
    const offer: TradeOffer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'base', index: 0, quantity: 4 }],
    };
    expect(canTrade(g, offer)).toBeNull();
    const next = trade(g, offer);
    expect(next.caravan).toBeNull();
    expect(canTrade(next, offer)).toBe('There is no caravan at the base.');
    expect(trade(next, offer)).toBe(next);
  });

  it('lets a survivor pay with their equipped weapon, and equips their next one', () => {
    let g = market(addItem([], 'painkillers', 1));
    const h1 = human(g, 'h1');
    // Two crowbars: the first equipped.
    const inv = addItem([], 'crowbar', 2).map((s, i) =>
      i === 0 ? { ...s, equipped: true as const } : s,
    );
    g = withInventory(g, 'h1', inv);
    expect(equippedWeapon(human(g, 'h1'))).toBe(human(g, 'h1').inventory[0]);
    const next = trade(g, {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'h1', index: 0, quantity: 1 }],
    });
    const after = human(next, h1.id);
    expect(after.inventory).toHaveLength(1);
    expect(after.inventory[0]?.equipped).toBe(true);
    expect(countItem(next.baseInventory, 'painkillers')).toBe(1);
  });

  it('takes from the right stacks when paying from several places at once', () => {
    let g = market(addItem([], 'pistol', 1), addItem([], 'firstAidKit', 3)); // $120 at base
    g = withInventory(g, 'h2', addItem(addItem([], 'painkillers', 2), 'firstAidKit', 4)); // $160 on h2
    const next = trade(g, {
      buy: [{ index: 0, quantity: 1 }],
      pay: [
        { from: 'base', index: 0, quantity: 3 },
        { from: 'h2', index: 1, quantity: 4 },
      ],
    });
    expect(countItem(next.baseInventory, 'pistol')).toBe(1);
    expect(countItem(next.baseInventory, 'firstAidKit')).toBe(0);
    expect(human(next, 'h2').inventory).toEqual(addItem([], 'painkillers', 2));
  });

  it('works with a real caravan arriving during play', () => {
    const seed = 'TRADE-PLAY';
    const arrival = eventsBetween(seed, 0, EVENT_RULES.periodDays * TURNS_PER_DAY - 1).find(
      (e) => e.kind === 'caravan',
    );
    const start = newGame(seed);
    if (!arrival) throw new Error('no caravan in the first period');
    let g: GameState = {
      ...start,
      turnsElapsed: arrival.turn - 1,
      base: { ...start.base, staticDefence: 100_000 },
      baseInventory: addItem([], 'firstAidKit', 99),
    };
    g = resolveTurn(g);
    const stock = g.caravan?.stock ?? [];
    expect(stock.length).toBeGreaterThan(0);
    // Everything but vehicles (too pricey for this test's payment).
    const lines = stock
      .map((s, index) => ({ s, index }))
      .filter(({ s }) => ITEMS[s.item].category !== 'vehicle');
    const offer: TradeOffer = {
      buy: lines.map(({ s, index }) => ({ index, quantity: s.quantity })),
      pay: [{ from: 'base', index: 0, quantity: 99 }],
    };
    expect(canTrade(g, offer)).toBeNull();
    const next = trade(g, offer);
    expect(next.caravan).toBeNull();
    for (const { s } of lines) expect(countItem(next.baseInventory, s.item)).toBeGreaterThan(0);
    // Gone for good: the next turns don't bring it back before the next period's caravan.
    const later = resolveTurn(resolveTurn(next));
    expect(later.caravan).toBeNull();
  });
});

describe('parking', () => {
  /** Enough rope to pay for a sedan (several stacks of up to 99). */
  const rope = Math.ceil(ITEMS.familySedan.value / ITEMS.painkillers.value);
  /** A caravan selling a sedan, paid for with base rope, and `parked` sedans at the base already. */
  const carMarket = (parked: number): GameState => {
    let base = addItem([], 'painkillers', rope);
    for (let i = 0; i < parked; i++) base = addItem(base, 'familySedan', 1);
    const g = market(addItem([], 'familySedan', 1), base);
    return {
      ...g,
      humans: g.humans.map((h) => ({
        ...h,
        inventory: h.inventory.filter((s) => ITEMS[s.item].category !== 'vehicle'),
      })),
    };
  };

  /** Buys the sedan with all the rope at the base. */
  const ropeOffer = (g: GameState): TradeOffer => ({
    buy: [{ index: 0, quantity: 1 }],
    pay: g.baseInventory.flatMap((s, index) =>
      s.item === 'painkillers' ? [{ from: 'base' as const, index, quantity: s.quantity }] : [],
    ),
  });

  it('refuses buying a vehicle when the base’s parking is full', () => {
    expect(canTrade(carMarket(2), ropeOffer(carMarket(2)))).toBeNull();
    expect(canTrade(carMarket(3), ropeOffer(carMarket(3)))).toMatch(/No parking space/);
  });

  it('lets a vehicle paid with free up its space', () => {
    const g = carMarket(3);
    const sedanIndex = g.baseInventory.findIndex((s) => s.item === 'familySedan');
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'base' as const, index: sedanIndex, quantity: 1 }],
    };
    expect(canTrade(g, offer)).toBeNull();
  });
});
