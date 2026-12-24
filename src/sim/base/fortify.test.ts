import { fightScore } from '../encounters';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { totalFortification } from './fortify';

/** A new run with this much Static Defence (a lot by default, so base events can't end it). */
function setup(staticDefence = 10_000): GameState {
  const game = newGame('FORTIFY');
  return { ...game, base: { ...game.base, staticDefence } };
}

describe('fortification', () => {
  it('is the Static Defence plus the fight score of everyone at the base', () => {
    const g = setup(40);
    const scores = g.humans.map((h) => fightScore(h, 0).result);
    expect(totalFortification(g).result).toBe(40 + scores.reduce((a, b) => a + b, 0));
    // Someone away doesn't count.
    const away = resolveTurn(setup(), [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    const home = away.humans.filter((h) => h.id !== 'h1').map((h) => fightScore(h, 0).result);
    expect(totalFortification(away).result).toBe(
      away.base.staticDefence + home.reduce((a, b) => a + b, 0),
    );
  });

  it('is only the defenders before a Static Defence is built', () => {
    const g = newGame('FORTIFY');
    expect(g.base.staticDefence).toBe(0);
    const scores = g.humans.map((h) => fightScore(h, 0).result);
    expect(totalFortification(g).result).toBe(scores.reduce((a, b) => a + b, 0));
  });

  it('adds floodlights while the power is on and someone is home', () => {
    const lit = (on: boolean, humans = setup().humans): GameState => ({
      ...setup(40),
      humans,
      base: {
        ...setup(40).base,
        facilities: ['generator'],
        generator: { on, fuelTurns: 4 },
      },
    });
    const dark = totalFortification(lit(false)).result;
    expect(totalFortification(lit(true)).result).toBe(dark + 50);
    expect(totalFortification(lit(true)).formula).toMatch(/floodlights/);
    expect(totalFortification(lit(true, [])).result).toBe(40);
  });

  it('is weaker at night, as every survivor’s fight score is', () => {
    const day = { ...setup(40), turnsElapsed: 0 };
    const night = { ...setup(40), turnsElapsed: 3 };
    const score = (g: GameState) =>
      g.humans.reduce((sum, h) => sum + fightScore(h, g.turnsElapsed).result, 0);
    expect(totalFortification(night).result).toBe(40 + score(night));
    expect(score(night)).toBeLessThan(score(day));
    expect(totalFortification(night).result).toBeLessThan(totalFortification(day).result);
  });
});
