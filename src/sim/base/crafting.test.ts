import { ITEMS, SKILLS, UNIQUE_ITEM_IDS, WORKSHOP_RULES, type ItemId } from '@/content';
import { GAME_OVER_REASON } from '../gameOver';
import { addItem, countItem, weaponTier, type Human } from '../humans';
import { canAssign } from '../missions';
import { activityOf } from '../needs';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { takeOffJobs } from '../jobs';
import { canStartCooking } from './cooking';
import {
  assignCrafter,
  canStartCrafting,
  cancelCrafting,
  craftableItems,
  craftTime,
  craftingTurnsLeft,
  recipeFor,
  startCrafting,
} from './crafting';

/** Engineering's attribute is set to this, so any Engineering from it up can be trained to. */
const ATTRIBUTE = 4;

/** `h` with exactly `engineering` (≥ 4) Engineering. */
const withEngineering = (h: Human, engineering: number): Human => ({
  ...h,
  attributes: { ...h.attributes, [SKILLS.engineering.attribute]: ATTRIBUTE },
  trainedSkills: { ...h.trainedSkills, engineering: engineering - ATTRIBUTE },
});

const MATERIALS = { wood: 50, components: 50, machineParts: 30, electronicParts: 20 } as const;

/** A game with a Workshop, h1 at Engineering `engineering` (default 4: no time saved) and plenty of materials. */
function workshopGame(opts: { workshop?: boolean; engineering?: number } = {}): GameState {
  const game = newGame('WORKSHOP');
  let inventory = game.baseInventory.filter((s) => !(s.item in MATERIALS));
  for (const [m, n] of Object.entries(MATERIALS)) inventory = addItem(inventory, m as ItemId, n);
  return {
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? withEngineering(h, opts.engineering ?? 4) : h)),
    base: {
      ...game.base,
      facilities: opts.workshop === false ? ['generator'] : ['generator', 'workshop'],
    },
    baseInventory: inventory,
  };
}

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
const count = (g: GameState, item: ItemId) => countItem(g.baseInventory, item);

describe('recipes', () => {
  it('costs what the weapon’s tier costs', () => {
    expect(recipeFor('screwdriver')?.group).toBe('Tier 1');
    expect(recipeFor('crowbar')?.group).toBe('Tier 2');
    expect(recipeFor('compoundBow')?.group).toBe('Tier 3');
    const top = WORKSHOP_RULES.weaponTiers[3];
    expect(recipeFor('assaultRifle')).toEqual({
      cost: top.cost,
      turns: top.turns,
      makes: 1,
      group: 'Tier 4',
    });
  });

  it('lists every weapon but the uniques by tier, then the supplies; nothing else can be crafted', () => {
    const items = craftableItems();
    const weapons = (Object.keys(ITEMS) as ItemId[]).filter(
      (i) => ITEMS[i].category === 'weapon' && !UNIQUE_ITEM_IDS.includes(i),
    );
    expect(items).toHaveLength(weapons.length + 3);
    expect(items.slice(-3)).toEqual(['whetstone', 'projectiles', 'ammo']);
    const tiers = items.slice(0, -3).map((i) => weaponTier(i) ?? 0);
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    expect(recipeFor('cannedBeans')).toBeNull();
    for (const unique of UNIQUE_ITEM_IDS) expect(recipeFor(unique)).toBeNull();
    expect(recipeFor('wood')).toBeNull();
  });

  it('takes 1 turn less for every 5 Engineering, but at least 1', () => {
    const g = workshopGame();
    expect(craftTime('assaultRifle', h1(g)).result).toBe(4);
    expect(craftTime('assaultRifle', withEngineering(h1(g), 10)).result).toBe(2);
    expect(craftTime('assaultRifle', withEngineering(h1(g), 40)).result).toBe(1);
    expect(craftTime('ammo', withEngineering(h1(g), 40)).result).toBe(1);
    expect(craftTime('assaultRifle', null).result).toBe(4);
  });
});

describe('the Forge (Workshop level 2)', () => {
  const forge = (): GameState => {
    const g = workshopGame();
    return { ...g, base: { ...g.base, levels: { workshop: 2 } } };
  };

  it('takes a turn less on every recipe, never under 1', () => {
    for (const item of craftableItems()) {
      const plain = recipeFor(item, 1)?.turns ?? 0;
      expect(recipeFor(item, 2)?.turns).toBe(Math.max(1, plain - 1));
    }
    expect(craftTime('assaultRifle', null, 2).result).toBe(
      craftTime('assaultRifle', null).result - 1,
    );
  });

  it('makes 50% more supplies, and still one weapon', () => {
    expect(recipeFor('ammo', 2)?.makes).toBe(9);
    expect(recipeFor('whetstone', 2)?.makes).toBe(6);
    expect(recipeFor('assaultRifle', 2)?.makes).toBe(1);
    const before = count(forge(), 'ammo');
    const g = resolveTurn(startCrafting(forge(), 'h1', 'ammo'));
    expect(count(g, 'ammo') - before).toBe(9);
  });

  it('finishes sooner in play, at the same cost', () => {
    expect(recipeFor('assaultRifle', 2)?.cost).toEqual(recipeFor('assaultRifle', 1)?.cost);
    let g = startCrafting(forge(), 'h1', 'assaultRifle');
    const plain = craftTime('assaultRifle', g.humans[0] ?? null, 1).result;
    for (let i = 0; i < plain - 1; i++) g = resolveTurn(g);
    expect(g.base.crafting).toBeNull();
    expect(count(g, 'assaultRifle')).toBe(1);
  });
});

describe('starting to craft', () => {
  it('needs a Workshop, materials and a free survivor at the base', () => {
    expect(canStartCrafting(workshopGame({ workshop: false }), 'h1', 'ammo')).toBe(
      'Build a Workshop to craft.',
    );
    const poor = { ...workshopGame(), baseInventory: [] };
    expect(canStartCrafting(poor, 'h1', 'whetstone')).toBe(
      'Needs 1 Machine Parts more at the base.',
    );
    expect(canStartCrafting(workshopGame(), 'h1', 'cannedBeans')).toBe(
      'Canned Beans can’t be crafted.',
    );
    expect(canStartCrafting({ ...workshopGame(), humans: [] }, 'h1', 'ammo')).toBe(
      GAME_OVER_REASON,
    );
  });

  it('uses the materials straight away; one job at a time; the crafter is busy', () => {
    const g = startCrafting(workshopGame(), 'h1', 'assaultRifle');
    expect(count(g, 'machineParts')).toBe(26);
    expect(count(g, 'electronicParts')).toBe(17);
    expect(count(g, 'wood')).toBe(50);
    expect(g.base.crafting).toEqual({
      crafterId: 'h1',
      item: 'assaultRifle',
      workDone: 0,
      spent: { machineParts: 4, electronicParts: 3 },
    });
    expect(canStartCrafting(g, 'h2', 'ammo')).toBe('Something is already being crafted.');
    expect(activityOf(g, 'h1')).toBe('crafting');
    const kitchen = { ...g, base: { ...g.base, facilities: ['kitchen' as const] } };
    expect(canStartCooking(kitchen, 'h1', ['wood'])).toBe(`${h1(g).info.firstName} is crafting.`);
    const location = g.locations[0];
    if (!location) throw new Error('no locations');
    expect(canAssign(g, 'h1', location.id, 'scout')).toMatch(/is crafting/);
  });

  it('gives the materials back when cancelled', () => {
    const before = workshopGame();
    const g = cancelCrafting(startCrafting(before, 'h1', 'assaultRifle'));
    expect(g.base.crafting).toBeNull();
    for (const m of Object.keys(MATERIALS) as ItemId[]) expect(count(g, m)).toBe(count(before, m));
  });

  it('saves a job in progress', () => {
    const g = startCrafting(workshopGame(), 'h1', 'crowbar');
    expect(deserialize(serialize(g))).toEqual(g);
  });
});

describe('crafting over turns', () => {
  it('puts a finished weapon in base storage at full durability, logs it and frees the crafter', () => {
    let g = startCrafting(workshopGame(), 'h1', 'compoundBow'); // tier 3: 3 turns
    expect(craftingTurnsLeft(g)).toBe(3);
    g = resolveTurn(resolveTurn(g));
    expect(g.base.crafting?.workDone).toBe(2);
    expect(count(g, 'compoundBow')).toBe(0);
    g = resolveTurn(g);
    expect(g.base.crafting).toBeNull();
    const bow = g.baseInventory.find((s) => s.item === 'compoundBow');
    expect(bow?.durability).toBe(ITEMS.compoundBow.durability);
    expect(g.log.some((l) => /crafted a Compound Bow at the Workshop/.test(l.message))).toBe(true);
    expect(activityOf(g, 'h1')).toBe('idle');
  });

  it('makes supplies in batches', () => {
    const g = resolveTurn(startCrafting(workshopGame(), 'h1', 'ammo'));
    expect(count(g, 'ammo') - count(workshopGame(), 'ammo')).toBe(
      WORKSHOP_RULES.supplies.ammo.makes,
    );
  });

  it('waits, keeping its work, when the crafter is taken off, until someone takes over', () => {
    let g = resolveTurn(startCrafting(workshopGame(), 'h1', 'assaultRifle'));
    g = takeOffJobs(g, 'h1');
    expect(g.base.crafting?.crafterId).toBeNull();
    expect(craftingTurnsLeft(g)).toBeNull();
    g = resolveTurn(g);
    expect(g.base.crafting?.workDone).toBe(1);
    g = assignCrafter(g, 'h2');
    expect(g.base.crafting?.crafterId).toBe('h2');
    for (let i = 0; i < 4 && g.base.crafting; i++) g = resolveTurn(g);
    expect(g.base.crafting).toBeNull();
    expect(count(g, 'assaultRifle')).toBe(1);
  });

  it('stays deterministic and never mutates over many turns', () => {
    const start = startCrafting(workshopGame(), 'h1', 'whetstone');
    const frozen = structuredClone(start);
    let a = start;
    let b = start;
    for (let i = 0; i < 30; i++) {
      a = resolveTurn(a);
      b = resolveTurn(b);
    }
    expect(a).toEqual(b);
    expect(start).toEqual(frozen);
  });
});
