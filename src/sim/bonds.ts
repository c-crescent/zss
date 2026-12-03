import { RELATIONSHIP_RULES } from '@/content';
import { traitMod, type HumanId } from './humans';
import { whereabouts } from './missions';
import type { GameState } from './state';

/**
 * Time spent together brings survivors closer. Each turn, everyone in the
 * same place gains RELATIONSHIP_RULES.perTurnTogether towards each other.
 */

/**
 * Which place a survivor is in, for bonding: the base, a group travelling
 * together, or a location they're at.
 */
export function placeOf(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed'>,
  humanId: HumanId,
): string {
  const where = whereabouts(state, [], humanId);
  if (where.type !== 'mission') return 'base';
  // At a location: anyone there is together. On the road: only their own group.
  return where.phase === 'onSite' ? `at:${where.location.id}` : `with:${where.mission.id}`;
}

/** Turn phase (end of the turn): +1 relationship, both ways, for everyone in the same place. */
export function bondTogether(draft: GameState): void {
  const { perTurnTogether, max } = RELATIONSHIP_RULES;
  const places = new Map<string, HumanId[]>();
  for (const h of draft.humans) {
    const place = placeOf(draft, h.id);
    places.set(place, [...(places.get(place) ?? []), h.id]);
  }
  for (const human of draft.humans) {
    const together = places.get(placeOf(draft, human.id)) ?? [];
    for (const otherId of together) {
      if (otherId === human.id) continue;
      const other = draft.humans.find((h) => h.id === otherId);
      // Sentimental, Social Butterfly and Loner change how fast they warm to others;
      // Cold Fish changes how fast others warm to them.
      const gain = Math.max(
        0,
        perTurnTogether +
          traitMod(human, 'bondPerTurn') +
          (other ? traitMod(other, 'bondTowards') : 0),
      );
      const current = human.info.relationships[otherId] ?? RELATIONSHIP_RULES.min;
      human.info.relationships[otherId] = Math.min(max, current + gain);
    }
  }
}
