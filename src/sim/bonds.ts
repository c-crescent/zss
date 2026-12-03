import { FACILITY_EFFECTS, RELATIONSHIP_RULES } from '@/content';
import { facilityLevel } from './base/building';
import { skillValue, traitMod, type Human, type HumanId } from './humans';
import { whereabouts } from './missions';
import type { GameState } from './state';

/**
 * Time spent together brings survivors closer. Each turn, everyone in the
 * same place gains RELATIONSHIP_RULES.perTurnTogether towards each other.
 */

/**
 * Change to the gain towards `other` from Charm (the charming warm to others
 * faster, and others warm to them faster: RELATIONSHIP_RULES.charmPerBonus)
 * and Intimidate (others warm slower to the intimidating, the price of their
 * Discipline: intimidatePerPenalty). May be negative; callers floor the gain at 0.
 */
export function charmBonus(human: Human, other: Human | undefined): number {
  const per = RELATIONSHIP_RULES.charmPerBonus;
  return (
    Math.floor(skillValue(human, 'charm') / per) +
    (other ? Math.floor(skillValue(other, 'charm') / per) : 0) -
    (other
      ? Math.floor(skillValue(other, 'intimidate') / RELATIONSHIP_RULES.intimidatePerPenalty)
      : 0)
  );
}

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

/**
 * Mess Hall (Dining Area level 2): a survivor who eats or drinks at the base
 * grows closer to everyone else there, `bondPerMeal` each, one way (towards
 * them). Mutates `human`, who must be in `draft`.
 */
export function bondOverMeal(draft: GameState, human: Human): void {
  const { messHallLevel, bondPerMeal } = FACILITY_EFFECTS.diningArea;
  if (facilityLevel(draft, 'diningArea') < messHallLevel) return;
  if (placeOf(draft, human.id) !== 'base') return;
  const { max, min } = RELATIONSHIP_RULES;
  for (const other of draft.humans) {
    if (other.id === human.id || placeOf(draft, other.id) !== 'base') continue;
    const gain = Math.max(
      0,
      bondPerMeal +
        traitMod(human, 'bondPerTurn') +
        traitMod(other, 'bondTowards') +
        charmBonus(human, other),
    );
    human.info.relationships[other.id] = Math.min(
      max,
      (human.info.relationships[other.id] ?? min) + gain,
    );
  }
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
          (other ? traitMod(other, 'bondTowards') : 0) +
          charmBonus(human, other),
      );
      const current = human.info.relationships[otherId] ?? RELATIONSHIP_RULES.min;
      human.info.relationships[otherId] = Math.min(max, current + gain);
    }
  }
}
