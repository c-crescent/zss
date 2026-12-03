import { SKILL_IDS, type ConstructionMaterial } from '@/content';
import { addItem, countItem, statMax, type Human } from '../humans';
import { newGame } from '../newGame';
import { withoutTraits } from '../testing';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  assignBuilder,
  canBuild,
  canUpgrade,
  cancelConstruction,
  constructionTurnsLeft,
  facilitySlotsUsed,
} from './building';
import { canDemolish, demolitionRefund, startDemolition } from './demolition';

/** A survivor whose Engineering skill is exactly `value`. */
function withEngineering(h: Human, value: number): Human {
  const intelligence = Math.min(10, value);
  const trained = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
  const changed: Human = {
    ...h,
    attributes: { ...h.attributes, intelligence },
    trainedSkills: { ...trained, engineering: value - intelligence },
  };
  const stamina = Math.min(h.stats.stamina, statMax(changed, 'stamina'));
  return { ...changed, stats: { ...changed.stats, stamina } };
}

/**
 * A game with a Kitchen (6 Wood, 6 Components, 2 Machine Parts; 8 turns)
 * at `kitchenLevel`, a Static Defence at level 2, no materials anywhere, and
 * survivors with Engineering `engineering`.
 */
function withKitchen(kitchenLevel = 1, engineering = 1): GameState {
  const game = withoutTraits(newGame('DEMOLISH'));
  const materials: string[] = ['wood', 'components', 'machineParts', 'electronicParts'];
  return {
    ...game,
    base: {
      ...game.base,
      staticDefence: 200,
      facilities: ['kitchen', 'staticDefence'],
      builtAtTurn: { kitchen: 0, staticDefence: 0 },
      levels: { kitchen: kitchenLevel, staticDefence: 2 },
    },
    baseInventory: game.baseInventory.filter((s) => !materials.includes(s.item)),
    humans: game.humans.map((h) => withEngineering({ ...h, inventory: [] }, engineering)),
  };
}

const stored = (game: GameState, m: ConstructionMaterial) => countItem(game.baseInventory, m);

/** Starts demolishing the Kitchen with h1 as the builder. */
function demolishKitchen(game: GameState): GameState {
  const started = startDemolition(game, 'kitchen');
  const builder = started.humans[0];
  if (!builder) throw new Error('no survivors');
  return assignBuilder(started, 'kitchen', builder.id);
}

describe('demolitionRefund', () => {
  it('gives back half the build cost, rounded down', () => {
    expect(demolitionRefund(withKitchen(1), 'kitchen')).toEqual({
      wood: 3,
      components: 3,
      machineParts: 1,
    });
  });

  it('counts every upgrade up to the current level', () => {
    // Build 6/6/2 + upgrade 3/3/1 = 9/9/3, halved and rounded down.
    expect(demolitionRefund(withKitchen(2), 'kitchen')).toEqual({
      wood: 4,
      components: 4,
      machineParts: 1,
    });
    // Static Defence 20 Wood + 10 Components, upgrade 10 + 5: 30/15 → 15/7.
    expect(demolitionRefund(withKitchen(), 'staticDefence')).toEqual({ wood: 15, components: 7 });
  });

  it('is nothing for a facility that isn’t built', () => {
    expect(demolitionRefund(withKitchen(), 'garden')).toEqual({});
  });
});

describe('canDemolish', () => {
  it('needs the facility built and nothing else under way on it', () => {
    const game = withKitchen();
    expect(canDemolish(game, 'kitchen')).toBeNull();
    expect(canDemolish(game, 'garden')).toBe("Garden isn't built.");
    const started = startDemolition(game, 'kitchen');
    expect(canDemolish(started, 'kitchen')).toBe('Kitchen is already being demolished.');
    const defence = startDemolition(game, 'staticDefence');
    expect(canUpgrade(defence, 'staticDefence')).toBe(
      'Static Defence is already being demolished.',
    );
  });

  it('leaves the state unchanged when refused', () => {
    const game = withKitchen();
    expect(startDemolition(game, 'garden')).toBe(game);
  });
});

describe('demolishing', () => {
  it('needs a builder, and takes the first build time less Engineering', () => {
    const started = startDemolition(withKitchen(2, 10), 'kitchen');
    const c = started.base.construction[0];
    expect(c).toMatchObject({ facility: 'kitchen', toLevel: 2, demolish: true, spent: {} });
    if (!c) return;
    expect(constructionTurnsLeft(started, c)).toBeNull();
    // Kitchen 8 turns (the level 2 upgrade doesn't count) − ⌊10 ÷ 5⌋ = 6.
    const assigned = demolishKitchen(withKitchen(2, 10));
    const job = assigned.base.construction[0];
    if (!job) return;
    expect(constructionTurnsLeft(assigned, job)).toBe(6);
  });

  it('doesn’t progress without a builder', () => {
    let game = startDemolition(withKitchen(), 'kitchen');
    for (let i = 0; i < 10; i++) game = resolveTurn(game);
    expect(game.base.facilities).toContain('kitchen');
    expect(game.base.construction[0]?.workDone).toBe(0);
  });

  it('keeps the facility working and its slot taken until it comes down, then frees it and refunds', () => {
    let game = demolishKitchen(withKitchen(2, 1)); // Engineering 1: the full 8 turns
    expect(facilitySlotsUsed(game)).toBe(2);
    for (let i = 0; i < 7; i++) game = resolveTurn(game);
    expect(game.base.facilities).toContain('kitchen');
    expect(stored(game, 'wood')).toBe(0);

    game = resolveTurn(game);
    expect(game.base.facilities).not.toContain('kitchen');
    expect(game.base.levels.kitchen).toBeUndefined();
    expect(game.base.builtAtTurn.kitchen).toBeUndefined();
    expect(game.base.construction).toEqual([]);
    expect(facilitySlotsUsed(game)).toBe(1);
    expect([
      stored(game, 'wood'),
      stored(game, 'components'),
      stored(game, 'machineParts'),
    ]).toEqual([4, 4, 1]);
    expect(game.log.some((e) => e.message.includes('demolished the Kitchen'))).toBe(true);
    // The builder is free again, and the Kitchen can be built anew.
    expect(game.base.construction.some((c) => c.builderId === game.humans[0]?.id)).toBe(false);
    expect(canBuild(game, 'kitchen')).toMatch(/^Needs/);
  });

  it('clears what the facility was doing: the Static Defence loses its points', () => {
    let game = startDemolition(withKitchen(1, 20), 'staticDefence');
    const builder = game.humans[0];
    if (!builder) return;
    game = assignBuilder(game, 'staticDefence', builder.id);
    for (let i = 0; i < 8; i++) game = resolveTurn(game);
    expect(game.base.facilities).not.toContain('staticDefence');
    expect(game.base.staticDefence).toBe(0);
  });

  it('can be cancelled, losing only the work done', () => {
    let game = demolishKitchen(withKitchen());
    game = resolveTurn(game);
    const cancelled = cancelConstruction(game, 'kitchen');
    expect(cancelled.base.construction).toEqual([]);
    expect(cancelled.base.facilities).toContain('kitchen');
    expect(stored(cancelled, 'wood')).toBe(stored(game, 'wood'));
  });

  it('survives a save round trip', () => {
    const game = demolishKitchen(withKitchen());
    expect(deserialize(serialize(game))).toEqual(game);
  });

  it('refunds into storage on top of what is there', () => {
    const game = withKitchen();
    let withWood = { ...game, baseInventory: addItem(game.baseInventory, 'wood', 5) };
    withWood = demolishKitchen(withWood);
    for (let i = 0; i < 8; i++) withWood = resolveTurn(withWood);
    expect(stored(withWood, 'wood')).toBe(8);
  });
});
