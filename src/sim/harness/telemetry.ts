import type { FacilityId, TraitId, WeatherId } from '@/content';
import { facilityLevel, isSpecial, maxStress } from '..';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';

/**
 * What a run did with each of the game's systems, counted by comparing the
 * game after each turn with the one before. It says how the play styles
 * really differ, and which systems a style never touches
 * (docs/balance.md, Play styles).
 */
export interface SystemTally {
  /** Turns spent by survivors at the base and out on missions, added up. */
  homeTurns: number;
  awayTurns: number;
  /** Visits started, and how many of them were 4+ turns away, to a special cache, or by car. */
  visits: number;
  farVisits: number;
  cacheVisits: number;
  drivenVisits: number;
  /** Hordes alerted on visits, and fights with hostile survivors. */
  alerts: number;
  hostileFights: number;
  /** Survivors who joined, by how they came. */
  recruits: { met: number; radio: number; story: number };
  /** The most survivors alive at once. */
  peakSurvivors: number;
  /** Bites, and how many of them were cured, cleaned or cut out. */
  bites: number;
  bitesBeaten: number;
  /** Caravans that came. */
  caravans: number;
  /** Story events answered, and how many were gambles that failed. */
  storyEvents: number;
  storyFailed: number;
  /** Sum over survivor-turns of stress as a share of the maximum. */
  stressShare: number;
  /** Per weather (or `clear`): survivor-turns lived in it, survivors lost other than to the base falling, and bites. */
  weather: Partial<
    Record<WeatherId | 'clear', { survivorTurns: number; lost: number; bites: number }>
  >;
  /** The day each facility was first finished, and its level at the end. */
  facilities: Partial<Record<FacilityId, { day: number; level: number }>>;
  /** The highest survivor level reached. */
  topLevel: number;
  /** The starting group's traits. */
  startingTraits: TraitId[];
}

export function newTally(start: GameState): SystemTally {
  return {
    homeTurns: 0,
    awayTurns: 0,
    visits: 0,
    farVisits: 0,
    cacheVisits: 0,
    drivenVisits: 0,
    alerts: 0,
    hostileFights: 0,
    recruits: { met: 0, radio: 0, story: 0 },
    peakSurvivors: start.humans.length,
    bites: 0,
    bitesBeaten: 0,
    caravans: 0,
    storyEvents: 0,
    storyFailed: 0,
    stressShare: 0,
    weather: {},
    facilities: {},
    topLevel: 1,
    startingTraits: start.humans.flatMap((h) => h.traits),
  };
}

/** Adds one turn to `tally`: `next` is the game right after `prev`'s turn was resolved. */
export function tallyTurn(tally: SystemTally, prev: GameState, next: GameState): void {
  const away = new Set(next.missions.flatMap((m) => m.humanIds));
  const kind = prev.weather.current?.kind ?? 'clear';
  const spell = (tally.weather[kind] ??= { survivorTurns: 0, lost: 0, bites: 0 });
  const before = new Map(prev.humans.map((h) => [h.id, h]));

  for (const h of next.humans) {
    if (away.has(h.id)) tally.awayTurns++;
    else tally.homeTurns++;
    tally.stressShare += h.stats.stress / maxStress(h);
    tally.topLevel = Math.max(tally.topLevel, h.stats.level);
    const was = before.get(h.id);
    if (!was) {
      const from = h.id.startsWith('radio-')
        ? 'radio'
        : h.id.startsWith('story-')
          ? 'story'
          : 'met';
      tally.recruits[from]++;
    }
    const old = was?.infection?.bittenAtTurn;
    if (h.infection && h.infection.bittenAtTurn !== old) {
      tally.bites++;
      spell.bites++;
    }
    if (old !== undefined && h.infection?.bittenAtTurn !== old) tally.bitesBeaten++;
  }
  spell.survivorTurns += next.humans.length;
  if (!next.baseAttacks.some((a) => a.fell)) {
    spell.lost += next.fallen.length - prev.fallen.length;
  }
  tally.peakSurvivors = Math.max(tally.peakSurvivors, next.humans.length);

  const known = new Map(prev.missions.map((m) => [m.id, m]));
  for (const m of next.missions) {
    const was = known.get(m.id);
    if (m.encounter && !was?.encounter) {
      if (m.encounter.hostile) tally.hostileFights++;
      else tally.alerts++;
    }
    if (was || m.kind !== 'visit') continue;
    const place = next.locations.find((l) => l.id === m.locationId);
    tally.visits++;
    if (place && place.distance >= 4) tally.farVisits++;
    if (place && isSpecial(place)) tally.cacheVisits++;
    if (m.outboundByVehicle) tally.drivenVisits++;
  }

  if (next.caravan && next.caravan.arrivedAtTurn !== prev.caravan?.arrivedAtTurn) tally.caravans++;
  const told = next.story.told.slice(prev.story.told.length);
  tally.storyEvents += told.length;
  tally.storyFailed += told.filter((t) => !t.worked).length;

  for (const id of next.base.facilities) {
    const level = facilityLevel(next, id);
    const entry = tally.facilities[id];
    if (entry) entry.level = level;
    else tally.facilities[id] = { day: Math.floor(next.turnsElapsed / TURNS_PER_DAY) + 1, level };
  }
}
