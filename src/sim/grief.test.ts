import { GRIEF_RULES } from '@/content';
import { removeDead } from './deaths';
import { griefFor } from './grief';
import { maxStress, type Human } from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';
import { withoutTraits } from './testing';
import { resolveTurn } from './turn';

const L = GRIEF_RULES.loss;
const half = (n: number) => Math.floor(n * GRIEF_RULES.awayShare);
const human = (g: GameState, id: string) => g.humans.find((h) => h.id === id) as Human;

/** A safe base where h2–h5 feel `bonds[id]` towards h1, everyone calm. */
function group(bonds: Record<string, number>): GameState {
  const g = withoutTraits(newGame('GRIEF'));
  return {
    ...g,
    base: { ...g.base, staticDefence: 100_000 },
    humans: g.humans.map((h) => ({
      ...h,
      stats: { ...h.stats, stress: 0, trauma: 0 },
      info: { ...h.info, relationships: { ...h.info.relationships, h1: bonds[h.id] ?? 0 } },
    })),
  };
}

/** Kills h1 (health 0) and runs the death check. */
function killH1(g: GameState): GameState {
  const draft = structuredClone(g);
  const h1 = human(draft, 'h1');
  h1.stats.health = 0;
  removeDead(draft);
  return draft;
}

describe('grief', () => {
  it('any death: those close grieve by tier, the rest are unmoved', () => {
    // The new group is h1–h3, so two tiers at a time.
    const after = killH1(group({ h2: 50, h3: 90 }));
    expect(human(after, 'h1')).toBeUndefined();
    expect(human(after, 'h2').stats).toMatchObject({
      trauma: L.Friend.trauma,
      stress: L.Friend.stress,
    });
    expect(human(after, 'h3').stats.trauma).toBe(L.Partners.trauma);
    const other = killH1(group({ h2: 70, h3: 30 }));
    expect(human(other, 'h2').stats.trauma).toBe(L['Close Friend'].trauma);
    expect(human(other, 'h3').stats).toMatchObject({ trauma: 0, stress: 0 });
  });

  it('those elsewhere feel half, rounded down', () => {
    const g = group({ h2: 90, h3: 50 });
    const first = g.locations[0];
    if (!first) throw new Error('no location');
    // h1 out on a visit; h2 and h3 at the base.
    const away = resolveTurn(g, [{ kind: 'visit', locationId: first.id, humanIds: ['h1'] }]);
    expect(away.missions[0]?.humanIds).toEqual(['h1']);
    const felt = griefFor(away, human(away, 'h1'));
    expect(felt.find((f) => f.id === 'h2')).toMatchObject({
      present: false,
      trauma: half(L.Partners.trauma),
      stress: half(L.Partners.stress),
    });
    // A Friend's 1 trauma halves to nothing.
    expect(felt.find((f) => f.id === 'h3')).toBeUndefined();
  });

  it('grief that reaches the limit kills a turn later, not in the same death check', () => {
    const g = group({ h2: 90 });
    const h2 = human(g, 'h2');
    const close: GameState = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h2'
          ? { ...h, stats: { ...h.stats, stress: maxStress(h2) - L.Partners.stress } }
          : h,
      ),
    };
    const after = killH1(close);
    expect(human(after, 'h2').stats.stress).toBe(maxStress(h2)); // at the limit, still here
    const next = resolveTurn(after);
    expect(human(next, 'h2')).toBeUndefined(); // the next turn's check
  });
});
