import { FACILITIES, WIN_DAY } from '@/content';
import type { RunSummary as Summary } from '@/sim';
import { duration } from '../../format';
import { SLOT_LABEL } from '../../labels';

export const facilityText = (f: Summary['facilities'][number]) =>
  `${FACILITIES[f.id].name}${f.level > 1 ? ` Lv ${f.level}` : ''}`;

/** The summary as plain text, to paste and share. */
export function summaryText(s: Summary): string {
  const lines = [
    `Zombie survival run ${s.seed}`,
    ...(s.won ? [`Won on Day ${WIN_DAY}`] : []),
    `${s.left ? 'Left on the trucks on' : s.alive > 0 ? 'Still holding out on' : 'Held out until'} Day ${s.clock.day}, ${SLOT_LABEL[s.clock.slot]} (${duration(s.turns)})`,
    ...(s.alive > 0 ? [`Survivors alive: ${s.alive}`] : []),
    `Survivors lost: ${s.survivorsLost}`,
  ];
  if (s.lastToFall) {
    lines.push(`Last to fall: ${s.lastToFall.name} (${s.lastToFall.cause}, ${s.lastToFall.place})`);
  }
  if (s.longestLived) {
    lines.push(`Longest-lived: ${s.longestLived.name} (${duration(s.longestLived.survivedTurns)})`);
  }
  if (s.deadliestPlace) {
    lines.push(`Deadliest place: ${s.deadliestPlace.place} (${s.deadliestPlace.count})`);
  }
  lines.push(
    `Facilities: ${s.facilities.length > 0 ? s.facilities.map(facilityText).join(', ') : 'none'}`,
  );
  return lines.join('\n');
}
