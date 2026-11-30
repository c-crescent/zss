import { BASE_RULES } from '@/content';
import { fightScore } from '../encounters';
import { canAssign } from '../missions';
import { activityOf } from '../needs';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { canAssignBuilder, startBuilding } from './building';
import { canFortify, setFortifying, totalFortification } from './fortify';
import { addItem } from '../humans';

/** A new run with strong walls (so base events can't end it) and these walls on top. */
function setup(fortification = 10_000): GameState {
  const game = newGame('FORTIFY');
  return { ...game, base: { ...game.base, fortification } };
}

describe('fortification', () => {
  it('is the base’s own score plus the fight score of everyone at the base', () => {
    const g = setup(40);
    const scores = g.humans.map((h) => fightScore(h).result);
    expect(totalFortification(g).result).toBe(40 + scores.reduce((a, b) => a + b, 0));
    // Someone away doesn't count.
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    const home = away.humans.filter((h) => h.id !== 'h1').map((h) => fightScore(h).result);
    expect(totalFortification(away).result).toBe(
      away.base.fortification + home.reduce((a, b) => a + b, 0),
    );
  });

  it('grows by 30 a turn for each survivor fortifying at the base, until taken off', () => {
    let g = setFortifying(setFortifying(setup(100), 'h1', true), 'h2', true);
    g = resolveTurn(g);
    expect(g.base.fortification).toBe(100 + 2 * BASE_RULES.fortifyPerTurn);
    g = resolveTurn(g); // a standing job: still at it
    expect(g.base.fortification).toBe(100 + 4 * BASE_RULES.fortifyPerTurn);
    g = resolveTurn(setFortifying(g, 'h2', false));
    expect(g.base.fortification).toBe(100 + 5 * BASE_RULES.fortifyPerTurn);
  });

  it('is busy work: it costs stamina like building', () => {
    const g = setFortifying(setup(), 'h1', true);
    expect(activityOf(g, 'h1')).toBe('fortifying');
    expect(activityOf(g, 'h2')).toBe('resting');
  });

  it('keeps fortifiers at the base: no missions, no building, no doubling up', () => {
    let g = setFortifying(setup(), 'h1', true);
    expect(canAssign(g, 'h1', g.locations[0]?.id ?? '', 'visit')).toMatch(/fortifying/);
    expect(canFortify(g, 'h1')).toMatch(/already fortifying/);
    g = {
      ...g,
      baseInventory: addItem(
        addItem(addItem([], 'wood', 20), 'components', 20),
        'machineParts',
        20,
      ),
    };
    g = startBuilding(g, 'latrine');
    expect(canAssignBuilder(g, 'latrine', 'h1')).toMatch(/fortifying/);
  });

  it('can’t take someone who is away or building', () => {
    const g = setup();
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(canFortify(away, 'h1')).toMatch(/away on a mission/);
  });
});
