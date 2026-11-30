import { VEHICLE_RULES } from '@/content';
import type { Mission } from './mission';
import {
  MISSION_SCHEDULES,
  missionProgress,
  missionSchedule,
  totalTurns,
  travelTurns,
  type MissionProgress,
} from './schedule';

type Trip = Pick<
  Mission,
  'kind' | 'startedAtTurn' | 'leftSiteAtTurn' | 'outboundByVehicle' | 'returnByVehicle'
>;

describe('MISSION_SCHEDULES', () => {
  it.each([1, 2, 3, 4, 5])(
    'visit, distance %i: the full distance each way, open-ended stay',
    (d) => {
      expect(MISSION_SCHEDULES.visit(d)).toEqual({ outbound: d, onSite: null, return: d });
    },
  );
});

describe('travelTurns', () => {
  it('is unchanged on foot', () => {
    for (const t of [0, 1, 4, 5]) {
      expect(travelTurns(t, false)).toBe(t);
      expect(travelTurns(t, undefined)).toBe(t);
    }
  });

  it('halves a driven leg, rounding up', () => {
    expect(VEHICLE_RULES.travelTimeMultiplier).toBe(0.5);
    expect([0, 1, 2, 3, 4, 5].map((t) => travelTurns(t, true))).toEqual([0, 1, 1, 2, 2, 3]);
  });
});

describe('missionSchedule', () => {
  it('matches the kind’s formula when nothing is driven', () => {
    expect(missionSchedule('scout', 4)).toEqual(MISSION_SCHEDULES.scout(4));
    expect(missionSchedule('visit', 4)).toEqual(MISSION_SCHEDULES.visit(4));
  });

  it('shortens each driven leg on its own, never the stay', () => {
    expect(missionSchedule('visit', 5, { outboundByVehicle: true })).toEqual({
      outbound: 3,
      onSite: null,
      return: 5,
    });
    expect(missionSchedule('visit', 5, { returnByVehicle: true })).toEqual({
      outbound: 5,
      onSite: null,
      return: 3,
    });
    expect(missionSchedule('scout', 5, { outboundByVehicle: true, returnByVehicle: true })).toEqual(
      { outbound: 2, onSite: 1, return: 2 },
    );
  });

  it('keeps a 0-turn leg at 0 when driven', () => {
    expect(missionSchedule('scout', 1, { outboundByVehicle: true, returnByVehicle: true })).toEqual(
      { outbound: 0, onSite: 1, return: 0 },
    );
  });
});

describe('totalTurns', () => {
  it('adds up a fixed-length trip', () => {
    expect(totalTurns({ outbound: 2, onSite: 1, return: 3 })).toBe(6);
  });
  it('is null for an open-ended stay', () => {
    expect(totalTurns(missionSchedule('visit', 3))).toBeNull();
  });
});

describe('missionProgress', () => {
  /** Progress at each turn from `from` to `to` (inclusive). */
  const timeline = (trip: Trip, distance: number, from: number, to: number) => {
    const out: MissionProgress[] = [];
    for (let t = from; t <= to; t++) out.push(missionProgress(trip, distance, t));
    return out;
  };

  it('scouting distance 1 skips both 0-turn legs: on site straight away', () => {
    const trip: Trip = { kind: 'scout', startedAtTurn: 10 };
    expect(missionProgress(trip, 1, 10)).toEqual({
      phase: 'onSite',
      turnsLeftInPhase: 1,
      turnsLeft: 1,
    });
  });

  it('counts a scouting trip down phase by phase (distance 4: 3 + 1 + 3)', () => {
    const trip: Trip = { kind: 'scout', startedAtTurn: 20 };
    expect(timeline(trip, 4, 20, 26)).toEqual([
      { phase: 'outbound', turnsLeftInPhase: 3, turnsLeft: 7 },
      { phase: 'outbound', turnsLeftInPhase: 2, turnsLeft: 6 },
      { phase: 'outbound', turnsLeftInPhase: 1, turnsLeft: 5 },
      { phase: 'onSite', turnsLeftInPhase: 1, turnsLeft: 4 },
      { phase: 'return', turnsLeftInPhase: 3, turnsLeft: 3 },
      { phase: 'return', turnsLeftInPhase: 2, turnsLeft: 2 },
      { phase: 'return', turnsLeftInPhase: 1, turnsLeft: 1 },
    ]);
  });

  it('never reports negative turns after a fixed trip should have ended', () => {
    const p = missionProgress({ kind: 'scout', startedAtTurn: 0 }, 2, 50);
    expect(p).toEqual({ phase: 'return', turnsLeftInPhase: 0, turnsLeft: 0 });
  });

  it('uses the driven legs of a scouting trip', () => {
    const trip: Trip = {
      kind: 'scout',
      startedAtTurn: 0,
      outboundByVehicle: true,
      returnByVehicle: true,
    };
    // distance 5: 4 → 2 there, 1 scouting, 4 → 2 back.
    expect(timeline(trip, 5, 0, 4).map((p) => `${p.phase}:${p.turnsLeft}`)).toEqual([
      'outbound:5',
      'outbound:4',
      'onSite:3',
      'return:2',
      'return:1',
    ]);
  });

  it('a visit has no known end until the group leaves the site', () => {
    const trip: Trip = { kind: 'visit', startedAtTurn: 4 };
    const [first, second, third, later] = [4, 5, 6, 100].map((t) => missionProgress(trip, 2, t));
    expect(first).toEqual({ phase: 'outbound', turnsLeftInPhase: 2, turnsLeft: null });
    expect(second).toEqual({ phase: 'outbound', turnsLeftInPhase: 1, turnsLeft: null });
    expect(third).toEqual({ phase: 'onSite', turnsLeftInPhase: null, turnsLeft: null });
    expect(later).toEqual({ phase: 'onSite', turnsLeftInPhase: null, turnsLeft: null });
  });

  it('a visit counts the trip home from leftSiteAtTurn, and stays on site before it', () => {
    const trip: Trip = { kind: 'visit', startedAtTurn: 0, leftSiteAtTurn: 10 };
    expect(missionProgress(trip, 3, 9).phase).toBe('onSite');
    expect(timeline(trip, 3, 10, 14)).toEqual([
      { phase: 'return', turnsLeftInPhase: 3, turnsLeft: 3 },
      { phase: 'return', turnsLeftInPhase: 2, turnsLeft: 2 },
      { phase: 'return', turnsLeftInPhase: 1, turnsLeft: 1 },
      { phase: 'return', turnsLeftInPhase: 0, turnsLeft: 0 },
      { phase: 'return', turnsLeftInPhase: 0, turnsLeft: 0 },
    ]);
  });

  it('a visit driven home halves the trip back (rounded up)', () => {
    const trip: Trip = {
      kind: 'visit',
      startedAtTurn: 0,
      leftSiteAtTurn: 8,
      returnByVehicle: true,
    };
    expect(missionProgress(trip, 5, 8)).toEqual({
      phase: 'return',
      turnsLeftInPhase: 3,
      turnsLeft: 3,
    });
  });

  it('turnsLeft of a fixed trip falls by exactly 1 each turn until it reaches 0', () => {
    for (const distance of [1, 2, 3, 4, 5]) {
      for (const driving of [false, true]) {
        const trip: Trip = {
          kind: 'scout',
          startedAtTurn: 3,
          outboundByVehicle: driving,
          returnByVehicle: driving,
        };
        const total = totalTurns(missionSchedule('scout', distance, trip)) ?? 0;
        const left = timeline(trip, distance, 3, 3 + total).map((p) => p.turnsLeft);
        expect(left).toEqual(Array.from({ length: total + 1 }, (_, i) => total - i));
      }
    }
  });
});
