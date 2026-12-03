import {
  ATTRIBUTE_IDS,
  FACILITIES,
  FACILITY_EFFECTS,
  HUMAN_RULES,
  SURVIVAL_RULES,
} from '@/content';
import type { Human } from '../humans';
import { canAssign } from '../missions';
import { activityOf } from '../needs';
import { newGame } from '../newGame';
import { canRest } from '../rest';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { assignBuilder, canAssignBuilder, startBuilding } from './building';
import { canStartCooking } from './cooking';
import {
  attributeChance,
  canTrain,
  finishTraining,
  setTrainee,
  trainsAttributes,
} from './training';
import { createRng } from '../rng';
import { produce } from 'immer';

const FX = FACILITY_EFFECTS.trainingArea;

/** A safe run with a Training Area at `level` (0: none), plenty of materials. */
function gym(level = 1, seed = 'TRAIN'): GameState {
  const g = newGame(seed);
  return {
    ...g,
    base: {
      ...g.base,
      staticDefence: 1_000_000,
      facilities: level > 0 ? ['trainingArea', 'kitchen'] : ['kitchen'],
      builtAtTurn: level > 0 ? { trainingArea: 0, kitchen: 0 } : { kitchen: 0 },
      levels: level > 0 ? { trainingArea: level, kitchen: 1 } : { kitchen: 1 },
    },
  };
}
const h1 = (g: GameState): Human => {
  const h = g.humans.find((x) => x.id === 'h1');
  if (!h) throw new Error('h1 is gone');
  return h;
};

describe('Training Area content', () => {
  it('trains at 3× stamina for 2× experience a point, with attributes at level 2', () => {
    expect(FACILITIES.trainingArea.maxLevel).toBe(2);
    expect(FX).toEqual({
      staminaMultiplier: 3,
      experienceMultiplier: 2,
      attributeLevel: 2,
      attributeChancePercent: 5,
      luckEffectiveness: 0.5,
    });
  });
});

describe('assigning a trainee', () => {
  it('takes one survivor at the base, once the Training Area is built', () => {
    expect(canTrain(gym(0), 'h1')).toBe('Build a Training Area first.');
    const g = setTrainee(gym(), 'h1');
    expect(g.base.traineeId).toBe('h1');
    expect(activityOf(g, 'h1')).toBe('training');
    expect(canTrain(g, 'h2')).toBe('Someone is already training.');
    expect(canTrain(g, 'h1')).toMatch(/already training/);
    expect(setTrainee(g, null).base.traineeId).toBeNull();
    expect(deserialize(serialize(g))).toEqual(g);
  });

  it('keeps the trainee at the base: no missions, building, cooking or resting', () => {
    const g = setTrainee(gym(), 'h1');
    expect(canAssign(g, 'h1', g.locations[0]?.id ?? '', 'visit')).toBe(
      `${h1(g).info.firstName} is training.`,
    );
    expect(canStartCooking(g, 'h1', ['cannedBeans'])).toMatch(/is training/);
    expect(canRest(g, 'h1')).toMatch(/is training/);
    const withBuild = startBuilding(
      {
        ...g,
        baseInventory: [
          { item: 'wood', quantity: 20 },
          { item: 'components', quantity: 10 },
        ],
      },
      'garden',
    );
    expect(canAssignBuilder(withBuild, 'garden', 'h1')).toMatch(/is training/);
  });

  it('refuses survivors busy elsewhere', () => {
    const g = gym();
    const building = assignBuilder(
      startBuilding(
        {
          ...g,
          baseInventory: [
            { item: 'wood', quantity: 20 },
            { item: 'components', quantity: 10 },
          ],
        },
        'garden',
      ),
      'garden',
      'h1',
    );
    expect(canTrain(building, 'h1')).toMatch(/is building/);
    const away = resolveTurn(g, [
      { kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(canTrain(away, 'h1')).toMatch(/away on a mission/);
  });
});

describe('a turn of training', () => {
  it('costs 3× the busy stamina and earns 6× the experience of a normal busy turn', () => {
    const g = setTrainee(gym(), 'h1');
    const next = resolveTurn(g);
    const cost = SURVIVAL_RULES.busyStaminaCost * FX.staminaMultiplier; // 15
    expect(h1(g).stats.stamina - h1(next).stats.stamina).toBe(cost);
    const xp = (h: Human) => h.stats.experience + 0; // (no level-up at this level)
    expect(xp(h1(next)) - xp(h1(g))).toBe(cost * FX.experienceMultiplier);
  });

  it('only spends what stamina is left', () => {
    const base = setTrainee(gym(), 'h1');
    const tired = {
      ...base,
      humans: base.humans.map((h) =>
        h.id === 'h1' ? { ...h, stats: { ...h.stats, stamina: 4 } } : h,
      ),
    };
    const next = resolveTurn(tired);
    expect(h1(next).stats.stamina).toBe(0);
    expect(h1(next).stats.experience - h1(tired).stats.experience).toBe(
      4 * FX.experienceMultiplier,
    );
  });

  it('is a standing job: still training next turn', () => {
    const g = resolveTurn(setTrainee(gym(), 'h1'));
    expect(g.base.traineeId).toBe('h1');
  });
});

describe('attribute gains (level 2)', () => {
  it('has a 5% chance, plus half the trainee’s Luck', () => {
    const luck = (n: number) => ({
      attributes: { ...h1(gym()).attributes, luck: n },
      inventory: [],
      traits: [],
    });
    expect(attributeChance(luck(0)).result).toBe(5);
    expect(attributeChance(luck(10)).result).toBe(10);
    expect(attributeChance(luck(20)).result).toBe(15);
    expect(trainsAttributes(gym(1))).toBe(false);
    expect(trainsAttributes(gym(2))).toBe(true);
  });

  /** Calls finishTraining `times` times on h1 (training) from one rng; returns the result and how many rolls raised something. */
  function rolls(level: number, times: number, trained = true, luck?: number) {
    let g = setTrainee(gym(level), 'h1');
    if (luck !== undefined) {
      g = {
        ...g,
        humans: g.humans.map((h) =>
          h.id === 'h1' ? { ...h, attributes: { ...h.attributes, luck } } : h,
        ),
      };
    }
    const rng = createRng(42);
    let gains = 0;
    for (let i = 0; i < times; i++) {
      const before = total(h1(g));
      g = produce(g, (d) => finishTraining(d, rng, trained));
      const diff = total(h1(g)) - before;
      expect(diff === 0 || diff === 1).toBe(true);
      gains += diff;
    }
    return { g, gains };
  }
  const total = (h: Human) => ATTRIBUTE_IDS.reduce((n, a) => n + h.attributes[a], 0);

  it('raises a random attribute by 1 about as often as the chance says, and logs it', () => {
    const { g, gains } = rolls(2, 400, true, 1); // 5.5%: about 22
    expect(gains).toBeGreaterThan(8);
    expect(gains).toBeLessThan(40);
    expect(g.log.some((e) => /training paid off: \+1/.test(e.message))).toBe(true);
    for (const a of ATTRIBUTE_IDS) {
      expect(h1(g).attributes[a]).toBeLessThanOrEqual(HUMAN_RULES.attributes.max);
    }
  });

  it('is likelier with more Luck', () => {
    // (Few enough rolls that attributes don't run into their maximum.)
    expect(rolls(2, 200, true, 20).gains).toBeGreaterThan(rolls(2, 200, true, 1).gains);
  });

  it('never raises anything at level 1, or on a turn they didn’t train', () => {
    expect(rolls(1, 500).gains).toBe(0);
    expect(rolls(2, 500, false).gains).toBe(0);
  });

  it('happens through resolveTurn at a level 2 Training Area', () => {
    let g = setTrainee(gym(2), 'h1');
    const start = total(h1(g));
    // A few turns at a time (they rest a little between, so they keep their stamina and health).
    for (let i = 0; i < 400 && total(h1(g)) === start; i++) {
      g = resolveTurn(g);
      g = {
        ...g,
        humans: g.humans.map((h) => ({
          ...h,
          stats: { ...h.stats, stamina: 60, hunger: 80, thirst: 80 },
        })),
      };
    }
    expect(total(h1(g))).toBe(start + 1);
  });
});
