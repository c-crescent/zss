import { FACILITIES, FACILITY_EFFECTS, RELATIONSHIP_RULES } from '@/content';
import { attackAt } from '../events';
import { addItem, fullName, randomSurvivorLevels, traitMod, type Human } from '../humans';
import { getClock } from '../time';
import { newGame } from '../newGame';
import { withoutTraits } from '../testing';
import { createRng } from '../rng';
import { deserialize, serialize } from '../save';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { canUpgrade } from './building';
import {
  acceptRadioRecruit,
  canAcceptRadioRecruit,
  declineRadioRecruit,
  radioCall,
  radioWorking,
} from './radio';
import { produce } from 'immer';

const RULES = FACILITY_EFFECTS.watchtower;

/** A safe run with a Watchtower at `level` and a Generator (on, with `fuel` turns). */
function tower(level: number, fuel = 1000, seed = 'RADIO'): GameState {
  const g = withoutTraits(newGame(seed));
  return {
    ...g,
    base: {
      ...g.base,
      staticDefence: 100_000,
      facilities: ['watchtower', 'generator'],
      builtAtTurn: { watchtower: 0, generator: 0 },
      levels: { watchtower: level, generator: 1 },
      generator: { on: true, fuelTurns: fuel },
    },
  };
}

/** The first turn from `from` on which the radio's roll hits for `seed` (and no attack hits). */
function hitTurn(seed: string, from = 0): number {
  for (let t = from; t < from + 2000; t++) {
    const rng = createRng(deriveSeed(seed, `${STREAMS.radio}/turn${t}`));
    if (rng.chance(RULES.recruitChance) && !attackAt(seed, t)) return t;
  }
  throw new Error('no hit');
}

describe('radio tower', () => {
  it('is Watchtower level 2, needs a Generator to upgrade, and only works with power', () => {
    expect(FACILITIES.watchtower.maxLevel).toBe(2);
    expect(RULES).toEqual({ radioLevel: 2, recruitChance: 0.05, relationshipBonus: 5 });
    const noGenerator = {
      ...tower(1),
      base: { ...tower(1).base, facilities: ['watchtower' as const] },
    };
    expect(canUpgrade(noGenerator, 'watchtower')).toMatch(/needs a Generator first/);
    expect(radioWorking(tower(2))).toBe(true);
    expect(radioWorking(tower(1))).toBe(false);
    expect(radioWorking(tower(2, 0))).toBe(false);
  });

  it('brings a friendly survivor on a turn its roll hits, and logs it', () => {
    const t = hitTurn('RADIO');
    const g = produce({ ...tower(2), turnsElapsed: t }, (d) => radioCall(d, false));
    expect(g.radioRecruit?.id).toBe(`radio-${t}`);
    const range = randomSurvivorLevels(getClock(t).week);
    expect(g.radioRecruit?.stats.level).toBeGreaterThanOrEqual(range.min);
    expect(g.radioRecruit?.stats.level).toBeLessThanOrEqual(range.max);
    expect(g.log.at(-1)?.message).toMatch(/Answering your radio call/);
    expect(deserialize(serialize(g))).toEqual(g);
  });

  it('makes no roll while the base is under attack, without power, or with someone already waiting', () => {
    const t = hitTurn('RADIO');
    const at = (g: GameState) => ({ ...g, turnsElapsed: t });
    expect(produce(at(tower(2)), (d) => radioCall(d, true)).radioRecruit).toBeNull();
    expect(produce(at(tower(2, 0)), (d) => radioCall(d, false)).radioRecruit).toBeNull();
    expect(produce(at(tower(1)), (d) => radioCall(d, false)).radioRecruit).toBeNull();
    const waiting = produce(at(tower(2)), (d) => radioCall(d, false));
    const again = produce({ ...waiting, turnsElapsed: hitTurn('RADIO', t + 1) }, (d) =>
      radioCall(d, false),
    );
    expect(again.radioRecruit?.id).toBe(`radio-${t}`);
  });

  it('never brings anyone on a turn a horde or raid hits, over a long run', () => {
    let g = tower(2, 100_000);
    for (let i = 0; i < 300; i++) {
      const before = g.radioRecruit;
      g = resolveTurn(g);
      if (g.radioRecruit && !before) {
        expect(attackAt(g.seed, g.turnsElapsed - 1)).toBe(false);
        g = declineRadioRecruit(g);
      }
    }
  });

  it('works through resolveTurn: someone turns up within a few hundred turns', () => {
    let g = tower(2, 100_000);
    for (let i = 0; i < 300 && !g.radioRecruit; i++) g = resolveTurn(g);
    expect(g.radioRecruit).not.toBeNull();
  });
});

describe('answering the radio', () => {
  /** A tower game with a survivor waiting (from the first hit) and h1 away on a visit. */
  function waiting(): GameState {
    const t = hitTurn('RADIO');
    const g = produce({ ...tower(2), turnsElapsed: t }, (d) => radioCall(d, false));
    return {
      ...g,
      missions: [
        {
          id: 'm1',
          kind: 'visit',
          locationId: g.locations[0]?.id ?? '',
          humanIds: ['h1'],
          startedAtTurn: t,
        },
      ],
    };
  }
  const roll = (seed: string, from: string, to: string) => {
    const { min, max } = RELATIONSHIP_RULES.starting;
    return createRng(deriveSeed(seed, `${STREAMS.relationships}/${from}/${to}`)).int(min, max);
  };

  it('takes them in: rolled relationships, +5 both ways with everyone at the base', () => {
    const g = waiting();
    const id = g.radioRecruit?.id ?? '';
    const next = acceptRadioRecruit(g);
    expect(next.radioRecruit).toBeNull();
    const recruit = next.humans.find((h) => h.id === id);
    expect(recruit).toBeDefined();
    const capped = (n: number) => Math.min(RELATIONSHIP_RULES.max, n);
    for (const other of g.humans) {
      const bonus = other.id === 'h1' ? 0 : RULES.relationshipBonus; // h1 is away
      // Traits shift what's felt towards someone (Well Liked), within the limits.
      const feel = (rolled: number, target: Human) =>
        Math.max(0, Math.min(RELATIONSHIP_RULES.max, rolled + traitMod(target, 'startingBond')));
      expect(recruit?.info.relationships[other.id]).toBe(
        capped(feel(roll(g.seed, id, other.id), other) + bonus),
      );
      const back = next.humans.find((h) => h.id === other.id)?.info.relationships[id];
      expect(back).toBe(capped(feel(roll(g.seed, other.id, id), recruit as Human) + bonus));
    }
    if (!recruit) throw new Error('no recruit');
    expect(next.log.at(-1)?.message).toBe(`${fullName(recruit)} joined the group at Base.`);
  });

  it('turns them away: they leave', () => {
    const g = waiting();
    const next = declineRadioRecruit(g);
    expect(next.radioRecruit).toBeNull();
    expect(next.humans).toHaveLength(g.humans.length);
    expect(next.log.at(-1)?.message).toMatch(/turned away/);
  });

  it('can’t take them in with no room at the base', () => {
    const g = waiting();
    const full = { ...g, base: { ...g.base, survivorSlots: g.humans.length } };
    expect(canAcceptRadioRecruit(full)).toMatch(/no room/);
    expect(acceptRadioRecruit(full)).toBe(full);
    expect(canAcceptRadioRecruit({ ...g, radioRecruit: null })).toMatch(/Nobody/);
  });

  it('keeps their items, with a weapon equipped', () => {
    const g = waiting();
    const withAxe = {
      ...g,
      radioRecruit: g.radioRecruit && { ...g.radioRecruit, inventory: addItem([], 'crowbar', 1) },
    };
    const next = acceptRadioRecruit(withAxe);
    const recruit = next.humans.find((h) => h.id === g.radioRecruit?.id);
    expect(recruit?.inventory[0]?.equipped).toBe(true);
  });
});
