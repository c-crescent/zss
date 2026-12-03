import { FACILITY_EFFECTS } from '@/content';
import { addItem, countItem } from '../humans';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { assignBuilder, startBuilding } from './building';
import {
  canFuelGenerator,
  fuelGenerator,
  generatorStatus,
  hasElectricity,
  setGeneratorOn,
  turnsPerFuel,
} from './generator';

const TURNS_PER_FUEL_1 = 2 * TURNS_PER_DAY;

/** A safe run with a built Generator (unless `built` is false) and `cans` Gas Cans in storage. */
function powered(cans: number, built = true): GameState {
  const game = newGame('POWER');
  return {
    ...game,
    humans: game.humans.map((h) => ({
      ...h,
      inventory: h.inventory.filter((s) => s.item !== 'gasCan'),
    })),
    baseInventory: cans > 0 ? addItem([], 'gasCan', cans) : [],
    base: {
      ...game.base,
      staticDefence: 100_000,
      facilities: built ? ['generator'] : [],
      builtAtTurn: built ? { generator: 0 } : {},
      levels: built ? { generator: 1 } : {},
    },
  };
}

describe('Generator fuel', () => {
  it('runs 2 days on a Gas Can', () => {
    expect(FACILITY_EFFECTS.generator.fuelItem).toBe('gasCan');
    expect(TURNS_PER_FUEL_1).toBe(2 * TURNS_PER_DAY);
  });

  it('runs 3 days on a Gas Can from level 2 (the efficient engine)', () => {
    const g = powered(2);
    const upgraded = { ...g, base: { ...g.base, levels: { generator: 2 } } };
    expect(turnsPerFuel(g)).toBe(2 * TURNS_PER_DAY);
    expect(turnsPerFuel(upgraded)).toBe(3 * TURNS_PER_DAY);
    expect(fuelGenerator(upgraded, 2).base.generator.fuelTurns).toBe(6 * TURNS_PER_DAY);
    // Fuel already in doesn't change when the upgrade comes.
    const fed = fuelGenerator(g, 1);
    expect(
      { ...fed, base: { ...fed.base, levels: { generator: 2 } } }.base.generator.fuelTurns,
    ).toBe(2 * TURNS_PER_DAY);
  });

  it('starts switched on with no fuel: no electricity until fed', () => {
    const g = powered(2);
    expect(g.base.generator).toEqual({ on: true, fuelTurns: 0 });
    expect(generatorStatus(g)).toBe('empty');
    expect(hasElectricity(g)).toBe(false);
    const fed = fuelGenerator(g, 1);
    expect(fed.base.generator.fuelTurns).toBe(TURNS_PER_FUEL_1);
    expect(countItem(fed.baseInventory, 'gasCan')).toBe(1);
    expect(hasElectricity(fed)).toBe(true);
    expect(deserialize(serialize(fed))).toEqual(fed);
  });

  it('takes fuel from storage first, then from survivors at the base', () => {
    let g = powered(1);
    g = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem(h.inventory, 'gasCan', 2) } : h,
      ),
    };
    const fed = fuelGenerator(g, 2);
    expect(countItem(fed.baseInventory, 'gasCan')).toBe(0);
    expect(countItem(fed.humans.find((h) => h.id === 'h1')?.inventory ?? [], 'gasCan')).toBe(1);
    expect(fed.base.generator.fuelTurns).toBe(2 * TURNS_PER_FUEL_1);
  });

  it('refuses without a Generator, or without enough Gas Cans', () => {
    expect(canFuelGenerator(powered(1, false))).toBe('Build a Generator first.');
    expect(canFuelGenerator(powered(0))).toBe('No Gas Can at the base.');
    expect(canFuelGenerator(powered(1), 2)).toBe('Only 1 Gas Can at the base.');
    expect(canFuelGenerator(powered(1), 0)).toMatch(/how many/);
  });

  it('uses a turn of fuel each turn it runs, and logs running dry', () => {
    let g = fuelGenerator(powered(1), 1);
    for (let i = 0; i < TURNS_PER_FUEL_1 - 1; i++) g = resolveTurn(g);
    expect(g.base.generator.fuelTurns).toBe(1);
    expect(hasElectricity(g)).toBe(true);
    g = resolveTurn(g);
    expect(g.base.generator.fuelTurns).toBe(0);
    expect(hasElectricity(g)).toBe(false);
    expect(g.log.some((e) => /run out of fuel/.test(e.message))).toBe(true);
    expect(resolveTurn(g).base.generator.fuelTurns).toBe(0);
  });

  it('uses no fuel while switched off, and keeps what’s in it', () => {
    let g = setGeneratorOn(fuelGenerator(powered(1), 1), false);
    expect(generatorStatus(g)).toBe('off');
    for (let i = 0; i < 10; i++) g = resolveTurn(g);
    expect(g.base.generator.fuelTurns).toBe(TURNS_PER_FUEL_1);
    g = resolveTurn(setGeneratorOn(g, true));
    expect(g.base.generator.fuelTurns).toBe(TURNS_PER_FUEL_1 - 1);
  });

  it('can’t be switched before it’s built', () => {
    const g = powered(0, false);
    expect(setGeneratorOn(g, false)).toBe(g);
    expect(generatorStatus(g)).toBe('none');
  });

  it('can be built by a builder, then fuelled', () => {
    let g = powered(1, false);
    g = {
      ...g,
      baseInventory: addItem(
        addItem(
          addItem(addItem(g.baseInventory, 'wood', 20), 'components', 20),
          'machineParts',
          20,
        ),
        'electronicParts',
        20,
      ),
    };
    g = assignBuilder(startBuilding(g, 'generator'), 'generator', 'h1');
    for (let i = 0; i < 30 && g.base.construction.length > 0; i++) g = resolveTurn(g);
    expect(generatorStatus(g)).toBe('empty');
    expect(hasElectricity(fuelGenerator(g, 1))).toBe(true);
  });
});
