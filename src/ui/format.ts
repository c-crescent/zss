import { HOURS_PER_TURN } from '@/sim';

/** Formats a weight in kilograms, e.g. 0.3 → "0.3 kg", 2.5 → "2.5 kg", 12 → "12 kg". */
export function formatKg(kg: number): string {
  return `${Number(kg.toFixed(2))} kg`;
}

/** Formats a signed change, e.g. 2 → "+2", -1 → "−1". */
export function signed(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

/**
 * A length of time given in turns, shown to the player in hours (1 turn =
 * 6 hours), switching to days from 24 hours: "6 hours", "18 hours",
 * "1 day", "1 day 6 hours", "56 days". The game keeps counting in turns;
 * this is only how it's displayed.
 */
export function duration(turnCount: number): string {
  const hours = turnCount * HOURS_PER_TURN;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (days === 0) return plural(hours, 'hour');
  return rest === 0 ? plural(days, 'day') : `${plural(days, 'day')} ${plural(rest, 'hour')}`;
}
