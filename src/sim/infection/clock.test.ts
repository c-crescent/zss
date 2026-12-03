import { INFECTION_RULES } from '@/content';
import type { Human, Infection } from '../humans';
import { HumanSchema } from '../humans';
import { itemFindWeight } from '../findWeight';
import { newGame } from '../newGame';
import {
  infectionClock,
  infectionProgress,
  infectionStage,
  isInfected,
  isSuppressed,
} from './clock';

const bite = (over: Partial<Infection> = {}): Infection => ({
  bittenAtTurn: 10,
  incubation: 12,
  site: 'leg',
  cutAttempted: false,
  cleanAttempted: false,
  suppressedFor: 0,
  suppressedTotal: 0,
  ...over,
});
const sick = (over: Partial<Infection> = {}): Pick<Human, 'infection'> => ({
  infection: bite(over),
});
const healthy: Pick<Human, 'infection'> = { infection: null };

describe('the infection clock', () => {
  it('is empty for a survivor who is not infected', () => {
    expect(isInfected(healthy)).toBe(false);
    expect(infectionClock(healthy, 50)).toBeNull();
    expect(infectionStage(healthy, 50)).toBeNull();
    expect(infectionProgress(healthy, 50)).toBeNull();
  });

  it('counts turns since the bite, and turns left', () => {
    expect(isInfected(sick())).toBe(true);
    expect(infectionClock(sick(), 10)).toEqual({ elapsed: 0, turnsLeft: 12 });
    expect(infectionClock(sick(), 15)).toEqual({ elapsed: 5, turnsLeft: 7 });
    expect(infectionClock(sick(), 22)).toEqual({ elapsed: 12, turnsLeft: 0 });
  });

  it('never runs backwards before the bite', () => {
    expect(infectionClock(sick(), 3)?.elapsed).toBe(0);
  });

  it('changes stage at exactly a third and two thirds of the incubation', () => {
    const at = (turn: number) => infectionStage(sick(), turn);
    expect(at(10)).toBe('bitten');
    expect(at(13)).toBe('bitten'); // 3 of 12
    expect(at(14)).toBe('feverish'); // 4 = a third
    expect(at(17)).toBe('feverish'); // 7
    expect(at(18)).toBe('critical'); // 8 = two thirds
    expect(at(22)).toBe('critical');
  });

  it('puts the boundaries in the right place when the incubation does not divide by 3', () => {
    const at = (turn: number) => infectionStage(sick({ incubation: 10 }), turn);
    expect(at(13)).toBe('bitten'); // 3 of 10: under a third
    expect(at(14)).toBe('feverish'); // 4 of 10: past a third
    expect(at(16)).toBe('feverish'); // 6 of 10: under two thirds
    expect(at(17)).toBe('critical'); // 7 of 10
  });

  it('fills the bar from 0 to 1 and stops at 1', () => {
    expect(infectionProgress(sick(), 10)).toBe(0);
    expect(infectionProgress(sick(), 16)).toBe(0.5);
    expect(infectionProgress(sick(), 22)).toBe(1);
    expect(infectionProgress(sick(), 99)).toBe(1);
  });

  it('does not move while paused: the paused turns come off the elapsed time', () => {
    // Bitten at 10, paused for 4 turns so far: at turn 20, only 6 have really run.
    const paused = sick({ suppressedFor: 4, suppressedTotal: 4 });
    expect(infectionClock(paused, 20)).toEqual({ elapsed: 6, turnsLeft: 6 });
    expect(infectionClock(paused, 21)?.elapsed).toBe(7);
    expect(isSuppressed(paused)).toBe(true);
    expect(isSuppressed(sick())).toBe(false);
    expect(isSuppressed(healthy)).toBe(false);
  });
});

describe('infection in saves and a new game', () => {
  const [first] = newGame('INFECT').humans;
  if (!first) throw new Error('no survivors');

  it('starts everyone healthy', () => {
    for (const h of newGame('INFECT').humans) expect(h.infection).toBeNull();
  });

  it('round-trips a bitten survivor through the save schema', () => {
    const human: Human = { ...first, infection: bite({ suppressedFor: 3, suppressedTotal: 5 }) };
    expect(HumanSchema.safeParse(human).success).toBe(true);
  });

  it('rejects a broken infection', () => {
    const rejects = (over: Partial<Infection>) =>
      HumanSchema.safeParse({ ...first, infection: bite(over) }).success;
    expect(rejects({ incubation: 0 })).toBe(false);
    expect(rejects({ bittenAtTurn: -1 })).toBe(false);
    expect(rejects({ suppressedFor: INFECTION_RULES.antibiotics.suppressTurns + 5 })).toBe(false);
    expect(rejects({ suppressedTotal: INFECTION_RULES.antibiotics.maxSuppressedTotal + 1 })).toBe(
      false,
    );
  });
});

describe('Antibiotics in loot', () => {
  it('are rarer than other medicine', () => {
    expect(itemFindWeight('antibiotics')).toBeLessThan(itemFindWeight('bandages'));
  });
});
