import { GRIEF_RULES } from '@/content';
import { canExileHuman, EXILE_CAUSE, exileGrief, exileHuman } from './exile';
import { GAME_OVER_REASON } from './gameOver';
import { addItem, countItem, fullName, type Human } from './humans';
import { advanceInfections } from './infection';
import { newGame } from './newGame';
import type { GameState } from './state';
import { withoutTraits } from './testing';
import { resolveTurn } from './turn';

const human = (g: GameState, id: string): Human | undefined => g.humans.find((h) => h.id === id);

/** A trait-free new game where everyone except h1 feels `bonds` towards h1 (0 by default). */
function group(bonds: Record<string, number> = {}, seed = 'EXILE'): GameState {
  const game = withoutTraits(newGame(seed));
  return {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1'
        ? h
        : {
            ...h,
            info: { ...h.info, relationships: { ...h.info.relationships, h1: bonds[h.id] ?? 0 } },
          },
    ),
  };
}

/** A quiet location 1 turn away, with h1 (carrying 2 Bandages) and whoever else ordered to visit. */
function visiting(g: GameState, humanIds: string[]): GameState {
  const first = g.locations[0];
  if (!first) throw new Error('no location');
  const loaded: GameState = {
    ...g,
    humans: g.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory: addItem([], 'bandages', 2) } : h,
    ),
    locations: [
      { ...first, distance: 1, hidden: { ...first.hidden, zombies: 'none', npc: null } },
      ...g.locations.slice(1),
    ],
  };
  return resolveTurn(loaded, [{ kind: 'visit', locationId: first.id, humanIds }]);
}

describe('voluntary exile', () => {
  it('sends them away for good, with a fallen record and a danger log', () => {
    const g = group();
    const lost = human(g, 'h1');
    if (!lost) throw new Error('no h1');
    const after = exileHuman(g, 'h1');
    expect(human(after, 'h1')).toBeUndefined();
    expect(after.fallen).toEqual([
      { name: fullName(lost), turn: 0, cause: EXILE_CAUSE, place: g.base.name, survivedTurns: 0 },
    ]);
    const last = after.log.at(-1);
    expect(last?.message).toBe(`${fullName(lost)} was exiled from ${g.base.name}.`);
    expect(last?.tone).toBe('danger');
    for (const h of after.humans) expect(h.info.relationships.h1).toBeUndefined();
  });

  it('takes them off their base job', () => {
    const g = group();
    const training: GameState = { ...g, base: { ...g.base, traineeId: 'h1' } };
    expect(exileHuman(training, 'h1').base.traineeId).toBeNull();
  });

  it('leaves their belongings in base storage', () => {
    const g = group();
    const loaded: GameState = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'serum', 2) } : h,
      ),
    };
    const before = countItem(loaded.baseInventory, 'serum');
    expect(countItem(exileHuman(loaded, 'h1').baseInventory, 'serum')).toBe(before + 2);
  });

  it('grieves by how close they were, as for any loss', () => {
    const grief = GRIEF_RULES.loss;
    const tiers = [grief.Friend, grief['Close Friend'], grief.Partners, { trauma: 0, stress: 0 }];
    const bonds = [50, 70, 90, 30];
    const others = group().humans.filter((h) => h.id !== 'h1');
    const g = group(Object.fromEntries(others.map((h, i) => [h.id, bonds[i % bonds.length] ?? 0])));
    const after = exileHuman(g, 'h1');
    others.forEach((h, i) => {
      const felt = tiers[i % tiers.length];
      if (!felt) return;
      const delta = (stat: 'trauma' | 'stress') =>
        (human(after, h.id)?.stats[stat] ?? 0) - (human(g, h.id)?.stats[stat] ?? 0);
      expect(delta('trauma')).toBe(felt.trauma);
      expect(delta('stress')).toBe(felt.stress);
    });
  });

  it('is the same as turning, at the base or on a visit, alone or not', () => {
    const bonds = { h2: 50, h3: 70, h4: 90, h5: 30 };
    const atBase = { ...group(bonds), turnsElapsed: 1 };
    const games = [atBase, visiting(group(bonds), ['h1', 'h2']), visiting(group(bonds), ['h1'])];
    for (const g of games) {
      const exiled = exileHuman(g, 'h1');
      // The same group, but h1 turns at the end of their countdown instead.
      const turned: GameState = structuredClone(g);
      const sick = human(turned, 'h1');
      if (!sick) throw new Error('no h1');
      sick.infection = {
        bittenAtTurn: g.turnsElapsed - 1,
        incubation: 1,
        site: 'leg',
        cutAttempted: false,
        cleanAttempted: false,
        suppressedFor: 0,
        suppressedTotal: 0,
      };
      advanceInfections(turned);
      expect(human(turned, 'h1')).toBeUndefined();
      // Only what is said about it differs.
      const told = { log: [], fallen: [] };
      expect({ ...turned, ...told }).toEqual({ ...exiled, ...told });
      expect(turned.fallen).toHaveLength(1);
    }
  });

  it('on a visit: the group grieves in full, those at base by half, and the location keeps their things', () => {
    const g = visiting(group({ h2: 90, h3: 90 }), ['h1', 'h2']);
    const baseTrauma = human(g, 'h3')?.stats.trauma ?? 0;
    const partnerTrauma = human(g, 'h2')?.stats.trauma ?? 0;
    const before = countItem(g.locations[0]?.hidden.items ?? [], 'bandages');
    const after = exileHuman(g, 'h1');
    expect(human(after, 'h1')).toBeUndefined();
    expect(human(after, 'h2')?.stats.trauma).toBe(partnerTrauma + GRIEF_RULES.loss.Partners.trauma);
    expect(human(after, 'h3')?.stats.trauma).toBe(
      baseTrauma + Math.floor(GRIEF_RULES.loss.Partners.trauma * GRIEF_RULES.awayShare),
    );
    expect(countItem(after.locations[0]?.hidden.items ?? [], 'bandages')).toBe(before + 2);
    expect(after.missions[0]?.humanIds).toEqual(['h2']);
  });

  it('alone on a visit, they just go and the mission ends', () => {
    const g = visiting(group(), ['h1']);
    const after = exileHuman(g, 'h1');
    expect(human(after, 'h1')).toBeUndefined();
    expect(after.missions).toEqual([]);
    expect(after.fallen).toHaveLength(1);
  });

  it('refuses the last survivor, the unknown, and once the run is over', () => {
    const g = group();
    const alone: GameState = { ...g, humans: g.humans.filter((h) => h.id === 'h1') };
    expect(canExileHuman(alone, 'h1')).toBe(
      `${human(alone, 'h1')?.info.firstName} is the last survivor.`,
    );
    expect(exileHuman(alone, 'h1')).toBe(alone);
    expect(canExileHuman(g, 'h99')).toBe('Unknown survivor.');
    expect(exileHuman(g, 'h99')).toBe(g);
    const over: GameState = { ...g, humans: [] };
    expect(canExileHuman(over, 'h1')).toBe(GAME_OVER_REASON);
    expect(exileHuman(over, 'h1')).toBe(over);
  });

  it('previews who would grieve, for the confirm dialog', () => {
    const g = group({ h2: 50, h3: 70 });
    expect(exileGrief(g, 'h1')).toEqual([
      {
        name: human(g, 'h2')?.info.firstName,
        trauma: GRIEF_RULES.loss.Friend.trauma,
        stress: GRIEF_RULES.loss.Friend.stress,
      },
      {
        name: human(g, 'h3')?.info.firstName,
        trauma: GRIEF_RULES.loss['Close Friend'].trauma,
        stress: GRIEF_RULES.loss['Close Friend'].stress,
      },
    ]);
    expect(exileGrief(g, 'h99')).toEqual([]);
  });
});
