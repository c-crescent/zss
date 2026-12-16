import { produce } from 'immer';
import {
  EVENT_RULES,
  SURVIVAL_RULES,
  WEATHER,
  WEATHER_IDS,
  WEATHER_RULES,
  type WeatherId,
} from '@/content';
import { eventsBetween, upcomingEvents, watchtowerRange } from './events';
import { newGame } from './newGame';
import { deserialize, serialize } from './save';
import type { GameState } from './state';
import { HOURS_PER_TURN, TURNS_PER_DAY } from './time';
import { resolveTurn } from './turn';
import { runWeather, weatherNow, weatherTurnsLeft, type Weather } from './weather';

/** A safe run (a huge Static Defence), optionally with `kind` weather from now for `turns`. */
function run(seed = 'WEATHER', kind?: WeatherId, turns = 3): GameState {
  const g = newGame(seed);
  const base = { ...g, base: { ...g.base, staticDefence: 1_000_000 } };
  if (!kind) return base;
  return {
    ...base,
    weather: {
      current: { kind, startedAtTurn: 0, endsAtTurn: turns },
      lastKind: kind,
      lastEndedAtTurn: null,
    },
  };
}

/** Every weather spell over `turns` turns of play, in order. */
function spells(seed: string, turns: number): Weather[] {
  let g = run(seed);
  const seen: Weather[] = [];
  for (let i = 0; i < turns; i++) {
    g = resolveTurn(g);
    const w = g.weather.current;
    if (w && seen.at(-1)?.startedAtTurn !== w.startedAtTurn) seen.push(w);
  }
  return seen;
}

describe('the weather schedule', () => {
  // Playing 400 turns is the slow part, so each seed's are played once for all the tests here.
  const bySeed = new Map(['W-1', 'W-2', 'W-3'].map((seed) => [seed, spells(seed, 400)] as const));
  const all = [...bySeed.values()].flat();

  it('comes and goes, each kind for its own length, one kind at a time', () => {
    expect(all.length).toBeGreaterThan(5);
    for (const w of all) {
      const turns = w.endsAtTurn - w.startedAtTurn;
      expect(turns).toBeGreaterThanOrEqual(WEATHER[w.kind].turns.min);
      expect(turns).toBeLessThanOrEqual(WEATHER[w.kind].turns.max);
    }
    expect(new Set(all.map((w) => w.kind))).toEqual(new Set(WEATHER_IDS));
  });

  it('is never the same kind twice in a row', () => {
    for (const list of bySeed.values()) {
      expect(list.length).toBeGreaterThan(5);
      for (let i = 1; i < list.length; i++) {
        expect(list[i]?.kind).not.toBe(list[i - 1]?.kind);
      }
    }
  });

  it('never picks the last kind, even when it is the only likely one', () => {
    const g = run('W-1');
    for (const last of WEATHER_IDS) {
      for (let t = 100; t < 600; t++) {
        const idle: GameState = {
          ...g,
          turnsElapsed: t,
          weather: { current: null, lastKind: last, lastEndedAtTurn: null },
        };
        const next = produce(idle, (d) => runWeather(d));
        if (next.weather.current) expect(next.weather.current.kind).not.toBe(last);
      }
    }
  });

  it('never starts within 3 days of the last ending (so never overlaps)', () => {
    for (const list of bySeed.values()) {
      for (let i = 1; i < list.length; i++) {
        const prev = list[i - 1];
        const next = list[i];
        if (!prev || !next) continue;
        expect(next.startedAtTurn - prev.endsAtTurn).toBeGreaterThanOrEqual(
          WEATHER_RULES.gapDays * TURNS_PER_DAY,
        );
      }
    }
  });

  it('is the same every time for a seed', () => {
    const played = bySeed.get('W-1')?.filter((w) => w.startedAtTurn <= 200);
    expect(spells('W-1', 200)).toEqual(played);
  });

  it('logs when it starts and ends, and is saved', () => {
    let g = run('W-1');
    for (let i = 0; i < 400 && !g.weather.current; i++) g = resolveTurn(g);
    expect(g.log.some((e) => /🌧️ Rain|🔥 Heat|❄️ Cold|⛈️ Storm|🌫️ Fog/.test(e.message))).toBe(true);
    expect(deserialize(serialize(g))).toEqual(g);
    while (g.weather.current) g = resolveTurn(g);
    expect(g.log.some((e) => /is over\./.test(e.message))).toBe(true);
  });

  it('ends on its last turn and counts down', () => {
    const g = { ...run('W-1', 'rain', 3), turnsElapsed: 1 };
    expect(weatherTurnsLeft(g)).toBe(2);
    const later = produce({ ...g, turnsElapsed: 3 }, (d) => runWeather(d));
    expect(weatherNow(later)).toBeNull();
    expect(later.weather.lastEndedAtTurn).toBe(3);
  });

  it('starts nothing during the gap after a spell', () => {
    const g = run('W-1');
    const gap = WEATHER_RULES.gapDays * TURNS_PER_DAY;
    for (let t = 1; t < gap; t++) {
      const recent = {
        ...g,
        turnsElapsed: 10 + t,
        weather: { current: null, lastKind: null, lastEndedAtTurn: 10 },
      };
      expect(produce(recent, (d) => runWeather(d)).weather.current).toBeNull();
    }
  });
});

describe('rain', () => {
  it('makes travelling cost 1 more stamina a turn, on foot or driving', () => {
    const order = (g: GameState) => [
      { kind: 'visit' as const, locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ];
    const far = (g: GameState): GameState => ({
      ...g,
      locations: g.locations.map((l, i) => (i === 0 ? { ...l, distance: 4 } : l)),
    });
    const stamina = (g: GameState) => g.humans.find((h) => h.id === 'h1')?.stats.stamina ?? 0;
    const dry = far(run());
    const wet = far(run('WEATHER', 'rain', 5));
    expect(stamina(dry) - stamina(resolveTurn(dry, order(dry)))).toBe(
      SURVIVAL_RULES.busyStaminaCost,
    );
    expect(stamina(wet) - stamina(resolveTurn(wet, order(wet)))).toBe(
      SURVIVAL_RULES.busyStaminaCost + WEATHER_RULES.rainTravelStaminaCost,
    );
  });

  it('halves how far the watchtower sees', () => {
    const tower = (g: GameState): GameState => ({
      ...g,
      base: { ...g.base, facilities: ['watchtower'] },
    });
    expect(watchtowerRange(run())).toBe(EVENT_RULES.warning.turnsAhead);
    const wet = tower(run('WEATHER', 'rain', 6));
    expect(watchtowerRange(wet)).toBe(Math.floor(EVENT_RULES.warning.turnsAhead / 2));
    const now = wet.turnsElapsed;
    expect(upcomingEvents(wet)).toEqual(eventsBetween(wet.seed, now + 1, now + 3));
  });
});

describe('heat wave', () => {
  it('makes everyone lose 2 more thirst a turn (9)', () => {
    const thirst = (g: GameState) => g.humans.find((h) => h.id === 'h1')?.stats.thirst ?? 0;
    const hot = run('WEATHER', 'heatWave', 5);
    expect(thirst(hot) - thirst(resolveTurn(hot))).toBe(9);
    const mild = run();
    expect(thirst(mild) - thirst(resolveTurn(mild))).toBe(SURVIVAL_RULES.thirstPerTurn);
  });

  it('is halved too for someone holding Bird of Prey: 9 thirst over two turns is 4 then 5', () => {
    const thirst = (g: GameState) => g.humans.find((h) => h.id === 'h1')?.stats.thirst ?? 0;
    const hot = run('WEATHER', 'heatWave', 5);
    const armed: GameState = {
      ...hot,
      humans: hot.humans.map((h) =>
        h.id === 'h1'
          ? {
              ...h,
              inventory: [{ item: 'birdOfPrey', quantity: 1, durability: 70, equipped: true }],
            }
          : h,
      ),
    };
    const one = resolveTurn(armed);
    const two = resolveTurn(one);
    expect([thirst(armed) - thirst(one), thirst(one) - thirst(two)]).toEqual([4, 5]);
  });
});

describe('watchtower warnings', () => {
  it('warns of each event once, even as rain shrinks and restores its range', () => {
    let g: GameState = run('WARN');
    g = { ...g, base: { ...g.base, facilities: ['watchtower'] } };
    /** The turn each warning is about: the turn it was given + its hours ÷ hours a turn. */
    const warnedFor: number[] = [];
    for (let i = 0; i < 200; i++) {
      // Rain on and off every few turns.
      if (i % 9 === 0) {
        const t = g.turnsElapsed;
        g = {
          ...g,
          weather: {
            current: { kind: 'rain', startedAtTurn: t, endsAtTurn: t + 4 },
            lastKind: 'rain',
            lastEndedAtTurn: null,
          },
        };
      }
      const before = g.log.length;
      g = resolveTurn(g);
      for (const e of g.log.slice(before)) {
        const m = /From the watchtower: .* in (\d+) hours/.exec(e.message);
        if (m) warnedFor.push(e.turn + Number(m[1]) / HOURS_PER_TURN);
      }
      if (g.humans.length === 0) break;
    }
    expect(new Set(warnedFor).size).toBe(warnedFor.length); // never twice
    // Every event that arrived during the run (after the first turn) was warned of first.
    const arrived = eventsBetween(g.seed, 2, g.turnsElapsed).map((e) => e.turn);
    for (const turn of arrived) expect(warnedFor).toContain(turn);
  });
});
