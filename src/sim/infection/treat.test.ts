import { INFECTION_RULES } from '@/content';
import { GAME_OVER_REASON } from '../gameOver';
import { addItem, countItem, HumanSchema, skillValue, statMax, type Human } from '../humans';
import { sharedGame } from '../testing';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  amputate,
  amputationPlan,
  canAmputate,
  canPutDown,
  cleanApplies,
  cleanChance,
  medicSkill,
  putDown,
  PUT_DOWN_CAUSE,
  tryCleanWound,
} from './treat';
import { produce } from 'immer';
import type { Infection } from '../humans';

const bite = (over: Partial<Infection> = {}): Infection => ({
  bittenAtTurn: 0,
  incubation: 12,
  site: 'leg',
  cutAttempted: false,
  cleanAttempted: false,
  suppressedFor: 0,
  suppressedTotal: 0,
  ...over,
});

type Setup = {
  turn?: number;
  infection?: Partial<Infection> | null;
  items?: [Parameters<typeof addItem>[1], number?][];
  health?: number;
  trauma?: number;
  clinic?: boolean;
  bonds?: Record<string, number>;
};

/** A new game at `turn` where h1 is bitten as given and carries these items. */
function setup(s: Setup = {}, seed = 'TREAT'): GameState {
  const game = sharedGame(seed);
  const turn = s.turn ?? 5;
  return {
    ...game,
    turnsElapsed: turn,
    base: s.clinic
      ? {
          ...game.base,
          facilities: [...game.base.facilities, 'clinic'],
          levels: { ...game.base.levels, clinic: 1 },
          builtAtTurn: { ...game.base.builtAtTurn, clinic: 0 },
        }
      : game.base,
    humans: game.humans.map((h) => {
      if (h.id !== 'h1') {
        const relationships = { ...h.info.relationships, h1: s.bonds?.[h.id] ?? 0 };
        return { ...h, info: { ...h.info, relationships } };
      }
      let inventory: Human['inventory'] = [];
      for (const [item, n] of s.items ?? []) inventory = addItem(inventory, item, n ?? 1);
      return {
        ...h,
        inventory,
        infection: s.infection === null ? null : bite({ bittenAtTurn: turn - 1, ...s.infection }),
        stats: {
          ...h.stats,
          health: s.health ?? statMax(h, 'health'),
          trauma: s.trauma ?? 0,
        },
      };
    }),
  };
}
const h1 = (g: GameState): Human => {
  const h = g.humans.find((x) => x.id === 'h1');
  if (!h) throw new Error('h1 is gone');
  return h;
};
const human = (g: GameState, id: string) => g.humans.find((h) => h.id === id);
const idx = (g: GameState, item: string) => h1(g).inventory.findIndex((s) => s.item === item);

describe('cleaning the wound', () => {
  it('only applies to a fresh bite in the Bitten stage, once', () => {
    expect(cleanApplies(setup(), h1(setup()))).toBe(true);
    const fresh = setup();
    expect(cleanApplies(fresh, { infection: null })).toBe(false);
    // Past the 2-turn window, though still in the Bitten stage (long incubation).
    const late = setup({ infection: { incubation: 40, bittenAtTurn: 2 } }); // 3 turns ago
    expect(cleanApplies(late, h1(late))).toBe(false);
    // Past the Bitten stage.
    const fevered = setup({ infection: { incubation: 12, bittenAtTurn: 1 } }); // elapsed 4
    expect(cleanApplies(fevered, h1(fevered))).toBe(false);
    const tried = setup({ infection: { cleanAttempted: true } });
    expect(cleanApplies(tried, h1(tried))).toBe(false);
  });

  it('chances 40 + Medicine + Luck, at most 95, 15 less for a body bite', () => {
    const g = setup();
    const human1 = h1(g);
    const expected = Math.min(95, 40 + skillValue(human1, 'medicine') + human1.attributes.luck);
    expect(cleanChance(g, human1).result).toBe(expected);
    const body = setup({ infection: { site: 'body' } });
    expect(cleanChance(body, h1(body)).result).toBe(expected - 15);
  });

  it('counts the best Medicine at the base when there is a Clinic', () => {
    const plain = setup({}, 'CLINIC');
    const clinic = setup({ clinic: true }, 'CLINIC');
    const best = Math.max(...clinic.humans.map((h) => skillValue(h, 'medicine')));
    expect(medicSkill(plain, h1(plain))).toBe(skillValue(h1(plain), 'medicine'));
    expect(medicSkill(clinic, h1(clinic))).toBe(best);
  });

  it('is allowed at full health, and works about as often as the chance says', () => {
    let cured = 0;
    const turns = 600;
    let chance = 0;
    for (let t = 2; t < turns + 2; t++) {
      const g = setup({ turn: t, items: [['antiseptic']] });
      chance = cleanChance(g, h1(g)).result;
      expect(canApplyBy(g)).toBeNull();
      const next = applyBy(g);
      const i = h1(next).infection;
      if (i === null) cured++;
      else expect(i.cleanAttempted).toBe(true);
      expect(h1(next).inventory.some((s) => s.item === 'antiseptic')).toBe(false);
    }
    expect(cured / turns).toBeGreaterThan(chance / 100 - 0.07);
    expect(cured / turns).toBeLessThan(chance / 100 + 0.07);
  });

  it('logs the outcome, and a failure closes the window for the next antiseptic', () => {
    for (let t = 2; t < 200; t++) {
      const g = setup({ turn: t, items: [['antiseptic', 2]] });
      const next = applyBy(g);
      if (h1(next).infection) {
        expect(next.log.at(-1)?.message).toMatch(/infection has taken hold/);
        expect(next.log.at(-1)?.tone).toBe('danger');
        expect(h1(next).infection?.cleanAttempted).toBe(true);
        // Full health and nothing to roll for: a second one is refused.
        expect(canApplyBy(next)).toMatch(/nothing to heal/);
        return;
      }
      expect(next.log.at(-1)?.message).toMatch(/cleaned the wound in time/);
    }
    throw new Error('never failed');
  });

  it('does nothing for the infection outside the window: Antiseptic only heals', () => {
    const g = setup({
      items: [['antiseptic']],
      infection: { incubation: 40, bittenAtTurn: 0 },
      health: 30,
    });
    const next = applyBy(g);
    expect(h1(next).infection).toEqual(h1(g).infection);
    expect(h1(next).stats.health).toBeGreaterThan(30);
  });

  it('is rolled when they use Antiseptic on their own to pull through', () => {
    for (let t = 2; t < 30; t++) {
      const g = setup({ turn: t, items: [['antiseptic']], health: 5 });
      const next = resolveTurn(g);
      expect(countItem(h1(next).inventory, 'antiseptic')).toBe(0);
      const i = h1(next).infection;
      expect(i === null || i.cleanAttempted).toBe(true);
    }
  });

  it('tryCleanWound leaves an uninfected survivor alone', () => {
    const g = produce(setup({ infection: null }), (d) => {
      const h = d.humans.find((x) => x.id === 'h1');
      if (h) tryCleanWound(d, h);
    });
    expect(g.log.length).toBe(0);
  });
});

// Antiseptic by hand, through the same entry point the inventory uses.
import { applyMedicine, canApplyMedicine } from '../medicine';
const applyBy = (g: GameState) => applyMedicine(g, 'h1', idx(g, 'antiseptic'));
const canApplyBy = (g: GameState) => canApplyMedicine(g, 'h1', idx(g, 'antiseptic'));

describe('amputation: refusals', () => {
  const ok = () => setup({ items: [['bandages']] });

  it('allows a bitten survivor with Bandages', () => {
    expect(canAmputate(ok(), 'h1')).toBeNull();
  });

  it('needs an infection, Bandages, and a stage before Critical', () => {
    const name = (g: GameState) => h1(g).info.firstName;
    const clean = setup({ infection: null, items: [['bandages']] });
    expect(canAmputate(clean, 'h1')).toBe(`${name(clean)} isn’t infected.`);
    expect(canAmputate(setup(), 'h1')).toMatch(/Needs Bandages/);
    const critical = setup({ items: [['bandages']], infection: { bittenAtTurn: -5 } }); // 10 of 12
    expect(canAmputate(critical, 'h1')).toMatch(/too far gone/);
    const fevered = setup({ items: [['bandages']], infection: { bittenAtTurn: 1 } }); // 4 of 12
    expect(canAmputate(fevered, 'h1')).toBeNull();
  });

  it('takes Bandages from base storage when the survivor is at the base', () => {
    const g = setup();
    const stored: GameState = {
      ...g,
      baseInventory: addItem(
        g.baseInventory.filter((s) => s.item !== 'bandages'),
        'bandages',
      ),
    };
    expect(canAmputate(stored, 'h1')).toBeNull();
    const next = amputate(stored, 'h1');
    expect(countItem(next.baseInventory, 'bandages')).toBe(0);
  });

  it('at a Clinic needs 30 health, and refuses once the game is over', () => {
    const weak = setup({ clinic: true, items: [['bandages']], health: 29 });
    expect(canAmputate(weak, 'h1')).toMatch(/at least 30 health/);
    expect(canAmputate({ ...ok(), humans: [] }, 'h1')).toBe(GAME_OVER_REASON);
    expect(canPutDown({ ...ok(), humans: [] }, 'h1')).toBe(GAME_OVER_REASON);
  });
});

describe('amputation at a Clinic', () => {
  const at = (site: Infection['site'], extra: Setup = {}) =>
    setup({ clinic: true, items: [['bandages']], infection: { site }, health: 100, ...extra });

  it('always works, and costs the arm’s price', () => {
    const g = at('arm', { trauma: 1 });
    const strength = h1(g).attributes.strength;
    const next = amputate(g, 'h1');
    const price = INFECTION_RULES.amputation.price.arm;
    expect(h1(next).infection).toBeNull();
    expect(h1(next).stats.health).toBe(100 - Math.ceil(100 * price.healthShare));
    expect(h1(next).stats.trauma).toBe(1 + price.trauma);
    expect(h1(next).attributes.strength).toBe(Math.max(1, strength - 2));
    expect(countItem(h1(next).inventory, 'bandages')).toBe(0);
    expect(next.log.at(-1)?.message).toMatch(/lost an arm/);
    expect(HumanSchema.safeParse(h1(next)).success).toBe(true);
  });

  it('costs Speed for a leg, and a point of each for the body', () => {
    const leg = at('leg');
    const speed = h1(leg).attributes.speed;
    expect(h1(amputate(leg, 'h1')).attributes.speed).toBe(Math.max(1, speed - 2));
    const body = at('body');
    const next = amputate(body, 'h1');
    expect(h1(next).attributes.strength).toBe(Math.max(1, h1(body).attributes.strength - 1));
    expect(h1(next).attributes.speed).toBe(Math.max(1, h1(body).attributes.speed - 1));
    expect(h1(next).stats.health).toBe(100 - Math.ceil(100 * 0.6));
    expect(h1(next).stats.trauma).toBe(3);
    expect(next.log.at(-1)?.message).toMatch(/cut out of their side/);
  });

  it('never takes an attribute below 1, and shrinks stats to their new maximum', () => {
    const g = at('arm');
    const weak: GameState = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, attributes: { ...h.attributes, strength: 2 } } : h,
      ),
    };
    const full = produce(weak, (d) => {
      const h = d.humans.find((x) => x.id === 'h1');
      if (h) h.stats.health = statMax(h, 'health');
    });
    const next = amputate(full, 'h1');
    expect(h1(next).attributes.strength).toBe(1);
    expect(HumanSchema.safeParse(h1(next)).success).toBe(true);
  });

  it('is certain whatever the odds: no roll, so every turn gives the same result', () => {
    for (let t = 0; t < 40; t++)
      expect(h1(amputate(at('leg', { turn: t + 2 }), 'h1')).infection).toBeNull();
  });

  it('plans a safe cut with no chance and no botch', () => {
    const plan = amputationPlan(at('leg'), 'h1');
    expect(plan).toMatchObject({ kind: 'clinic', chance: null, botchedHealth: null });
  });
});

describe('improvised amputation (no Clinic)', () => {
  const at = (extra: Setup = {}, site: Infection['site'] = 'leg') =>
    setup({ items: [['bandages']], infection: { site }, health: 100, ...extra });

  it('plans the odds, the price with an extra trauma, and the botched cost', () => {
    const g = at();
    const plan = amputationPlan(g, 'h1');
    const human1 = h1(g);
    const want = Math.min(90, 40 + skillValue(human1, 'medicine') + human1.attributes.luck);
    expect(plan?.kind).toBe('improvised');
    expect(plan?.chance?.result).toBe(want);
    expect(plan?.price.trauma).toBe(INFECTION_RULES.amputation.price.leg.trauma + 1);
    expect(plan?.botchedHealth).toBe(Math.ceil(100 * 0.6));
    const body = amputationPlan(at({}, 'body'), 'h1');
    expect(body?.chance?.result).toBe(want - 15);
  });

  it('works about as often as the chance says; a miss keeps the infection and costs health', () => {
    let worked = 0;
    let failed = 0;
    let chance = 0;
    for (let t = 2; t < 502; t++) {
      const g = at({ turn: t, trauma: 0 });
      chance = amputationPlan(g, 'h1')?.chance?.result ?? 0;
      const next = amputate(g, 'h1');
      if (h1(next).infection === null) {
        worked++;
        expect(h1(next).stats.trauma).toBe(INFECTION_RULES.amputation.price.leg.trauma + 1);
        expect(h1(next).stats.health).toBe(100 - 40);
      } else {
        failed++;
        expect(h1(next).infection?.cutAttempted).toBe(true);
        expect(h1(next).stats.health).toBe(100 - 60);
        expect(h1(next).stats.trauma).toBe(2);
        expect(h1(next).attributes).toEqual(h1(g).attributes);
        expect(countItem(h1(next).inventory, 'bandages')).toBe(0);
        expect(next.log.at(-1)?.message).toMatch(/went wrong/);
      }
    }
    expect(worked + failed).toBe(500);
    expect(worked / 500).toBeGreaterThan(chance / 100 - 0.08);
    expect(worked / 500).toBeLessThan(chance / 100 + 0.08);
  });

  it('closes the improvised route after a miss, but a Clinic can still cut', () => {
    for (let t = 2; t < 200; t++) {
      const g = at({ turn: t });
      const next = amputate(g, 'h1');
      if (!h1(next).infection) continue;
      const again = {
        ...next,
        humans: next.humans.map((h) =>
          h.id === 'h1' ? { ...h, inventory: addItem(h.inventory, 'bandages') } : h,
        ),
      };
      expect(canAmputate(again, 'h1')).toMatch(/Only a Clinic/);
      const clinic: GameState = {
        ...again,
        base: {
          ...again.base,
          facilities: [...again.base.facilities, 'clinic'],
          levels: { ...again.base.levels, clinic: 1 },
          builtAtTurn: { ...again.base.builtAtTurn, clinic: 0 },
        },
      };
      expect(canAmputate(clinic, 'h1')).toBeNull();
      return;
    }
    throw new Error('never missed');
  });

  it('can kill them when it goes wrong, but a success never does', () => {
    let died = false;
    let survived = false;
    for (let t = 2; t < 300 && !(died && survived); t++) {
      const g = at({ turn: t, health: 1 });
      const next = amputate(g, 'h1');
      if (h1(next).infection) {
        expect(h1(next).stats.health).toBe(0);
        // (With no medicine anywhere to pull through on.)
        const after = resolveTurn({ ...next, baseInventory: [] });
        expect(after.fallen.map((f) => f.cause)).toContain('Died of their wounds');
        died = true;
      } else {
        expect(h1(next).stats.health).toBe(1);
        survived = true;
      }
    }
    expect(died).toBe(true);
    expect(survived).toBe(true);
  });

  it('is the same on the same turn', () => {
    for (let t = 2; t < 60; t++) {
      expect(h1(amputate(at({ turn: t }), 'h1')).infection).toEqual(
        h1(amputate(at({ turn: t }), 'h1')).infection,
      );
    }
  });
});

describe('putting a survivor down', () => {
  it('refuses someone who is not infected', () => {
    const g = setup({ infection: null });
    expect(canPutDown(g, 'h1')).toMatch(/isn’t infected/);
    expect(putDown(g, 'h1')).toBe(g);
  });

  it('kills them with their own cause, leaves their things, and logs it', () => {
    const g = setup({ items: [['serum', 2]], infection: { bittenAtTurn: -5 } }); // even a Critical one
    const before = countItem(g.baseInventory, 'serum');
    const next = putDown(g, 'h1');
    expect(human(next, 'h1')).toBeUndefined();
    expect(next.fallen.map((f) => f.cause)).toEqual([PUT_DOWN_CAUSE]);
    expect(countItem(next.baseInventory, 'serum')).toBe(before + 2);
    expect(next.log.at(-1)?.tone).toBe('danger');
    expect(next.log.at(-1)?.message).toMatch(/was put down after a bite/);
  });

  it('shakes those close to them at the same place, by tier', () => {
    const g = setup({}, 'MERCY');
    const bonds = { h2: 50, h3: 70, h4: 90, h5: 30 };
    const withBonds = setup({ bonds }, 'MERCY');
    const next = putDown(withBonds, 'h1');
    const trauma = (s: GameState, id: string) => human(s, id)?.stats.trauma ?? 0;
    const p = INFECTION_RULES.putDown;
    for (const [id, expected] of [
      ['h2', p.Friend],
      ['h3', p['Close Friend']],
      ['h4', p.Partners],
      ['h5', 0],
    ] as const) {
      if (human(withBonds, id)) expect(trauma(next, id) - trauma(withBonds, id)).toBe(expected);
    }
    expect(g.humans.length).toBeGreaterThan(2);
  });
});
