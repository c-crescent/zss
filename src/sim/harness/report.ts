import { WIN_DAY } from '@/content';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import type { RunResult } from './run';

/**
 * Turns a batch of runs into the numbers the balance targets are written in
 * (docs/balance.md): the share lost by given days, the median day lost, what
 * killed the last survivor, what felled the base, and the defence capacity
 * curve (what met each attack, next to its strength).
 */

/** The days the survival curve is read at. */
export const CHECK_DAYS = [7, 14, 21, 28, 35, 40, 49, 56, 70] as const;

/** The target share lost (percent, cumulative) by a day, with the allowed distance. A day with no entry has no target. */
export const TARGETS: Partial<Record<number, { lost: number; tolerance: number }>> = {
  7: { lost: 2, tolerance: 3 },
  14: { lost: 10, tolerance: 3 },
  21: { lost: 22, tolerance: 5 },
  28: { lost: 45, tolerance: 5 },
  35: { lost: 68, tolerance: 5 },
  40: { lost: 80, tolerance: 3 },
  49: { lost: 93, tolerance: 4 },
  56: { lost: 97, tolerance: 3 },
};

export interface BatchSummary {
  bot: string;
  runs: number;
  /** For each check day: percent of runs lost on or before that day. */
  lostBy: {
    day: number;
    percent: number;
    target?: { lost: number; tolerance: number };
    ok?: boolean;
  }[];
  /** The median day the run ended (runs that survived count as the cap). */
  medianDay: number;
  /** Percent of runs still alive at the cap. */
  survivedPercent: number;
  /** Percent of runs won (alive at dawn on WIN_DAY). */
  wonPercent: number;
  /** What killed the last survivor, most common first. */
  causes: { cause: string; percent: number }[];
  /** Average survivors alive at the end of each week. */
  survivorsByWeek: number[];
  /**
   * The base-fall split (percent of runs): a horde broke through or raiders
   * took the base (undefended: nobody was home, counted in the other two as well); never is the
   * share of runs whose base still stood at the end.
   */
  baseFalls: { horde: number; raid: number; undefended: number; never: number };
  /**
   * The defence capacity curve (docs/balance.md, The harness): per week (1-based),
   * the attacks that arrived, their average strength, and the average
   * capacity that met them (Static Defence + the defenders' total fight
   * score, before a raid's unsettling and before the wall took its share).
   */
  defenceByWeek: {
    week: number;
    attacks: number;
    avgStrength: number;
    avgCapacity: number;
  }[];
}

const pct = (n: number, of: number) => (of === 0 ? 0 : (100 * n) / of);
const weekOf = (turn: number) => Math.floor(turn / (DAYS_PER_WEEK * TURNS_PER_DAY)) + 1;

/** Summarises runs of one bot. */
export function summarize(results: readonly RunResult[]): BatchSummary {
  const runs = results.length;
  const lostBy = CHECK_DAYS.map((day) => {
    const percent = pct(results.filter((r) => r.lost && r.day <= day).length, runs);
    const target = TARGETS[day];
    return {
      day,
      percent,
      ...(target ? { target, ok: Math.abs(percent - target.lost) <= target.tolerance } : {}),
    };
  });
  const days = results.map((r) => r.day).sort((a, b) => a - b);
  const counts = new Map<string, number>();
  for (const r of results) if (r.cause) counts.set(r.cause, (counts.get(r.cause) ?? 0) + 1);
  const felled = results.map((r) => r.attacks.find((a) => a.fell) ?? null);
  const felledBy = (match: (a: NonNullable<(typeof felled)[number]>) => boolean) =>
    felled.filter((a) => a !== null && match(a)).length;
  const capacity = new Map<number, { attacks: number; strength: number; capacity: number }>();
  for (const r of results) {
    for (const a of r.attacks) {
      const week = weekOf(a.turn);
      const bucket = capacity.get(week) ?? { attacks: 0, strength: 0, capacity: 0 };
      bucket.attacks += 1;
      bucket.strength += a.strength;
      bucket.capacity += a.wall + a.fight;
      capacity.set(week, bucket);
    }
  }
  const weeksSeen = Math.max(0, ...results.map((r) => r.weeks.length));
  return {
    bot: results[0]?.bot ?? '',
    runs,
    lostBy,
    medianDay: days[Math.floor(days.length / 2)] ?? 0,
    survivedPercent: pct(results.filter((r) => !r.lost).length, runs),
    wonPercent: pct(results.filter((r) => r.won).length, runs),
    causes: [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([cause, n]) => ({ cause, percent: pct(n, runs) })),
    survivorsByWeek: Array.from({ length: weeksSeen }, (_, w) => {
      const alive = results.map((r) => r.weeks[w]?.survivors ?? 0);
      return alive.reduce((a, b) => a + b, 0) / Math.max(1, runs);
    }),
    baseFalls: {
      horde: pct(
        felledBy((a) => a.kind === 'horde'),
        runs,
      ),
      raid: pct(
        felledBy((a) => a.kind === 'raid'),
        runs,
      ),
      undefended: pct(
        felledBy((a) => a.defenders === 0),
        runs,
      ),
      never: pct(runs - felled.filter((a) => a !== null).length, runs),
    },
    defenceByWeek: [...capacity]
      .sort(([a], [b]) => a - b)
      .map(([week, b]) => ({
        week,
        attacks: b.attacks,
        avgStrength: b.strength / b.attacks,
        avgCapacity: b.capacity / b.attacks,
      })),
  };
}

/** A plain-text report of a summary, with each target marked ok or off. */
export function formatSummary(s: BatchSummary): string {
  const lines = [`Bot "${s.bot}", ${s.runs} runs`, '', 'Day  Lost%   Target       '];
  for (const row of s.lostBy) {
    const t = row.target
      ? `${row.target.lost}% ±${row.target.tolerance}  ${row.ok ? 'ok' : 'OFF'}`
      : '';
    lines.push(`${String(row.day).padStart(3)}  ${row.percent.toFixed(1).padStart(5)}   ${t}`);
  }
  lines.push(
    '',
    `Median day lost: ${s.medianDay}   Alive at the cap: ${s.survivedPercent.toFixed(1)}%`,
    `Won (alive at dawn on day ${WIN_DAY}): ${s.wonPercent.toFixed(1)}%`,
  );
  lines.push('', 'Last survivor lost to:');
  for (const c of s.causes.slice(0, 8))
    lines.push(`  ${c.percent.toFixed(1).padStart(5)}%  ${c.cause}`);
  lines.push(
    '',
    `Base fell to: horde ${s.baseFalls.horde.toFixed(1)}%, raid ${s.baseFalls.raid.toFixed(1)}%` +
      ` (${s.baseFalls.undefended.toFixed(1)}% with nobody home), neither ${s.baseFalls.never.toFixed(1)}%.`,
  );
  if (s.defenceByWeek.length > 0) {
    lines.push('', 'Week  Attacks  Strength  Capacity');
    for (const d of s.defenceByWeek) {
      lines.push(
        `${String(d.week).padStart(4)}  ${String(d.attacks).padStart(7)}  ${d.avgStrength.toFixed(0).padStart(8)}  ${d.avgCapacity.toFixed(0).padStart(8)}`,
      );
    }
  }
  lines.push(
    '',
    `Survivors by end of week: ${s.survivorsByWeek.map((n) => n.toFixed(1)).join(', ')}`,
  );
  return lines.join('\n');
}
