/**
 * SURVIVAL RULES
 *
 * What every turn costs a survivor. Applied at the end of each turn by the
 * needs phase (src/sim/needs.ts).
 *
 * Survivors also look after themselves: they eat and drink when hunger or
 * thirst gets low, and use medicine rather than die of trauma (see needs.ts).
 *
 * A survivor is **busy** on a turn if they're travelling (to or from a
 * location), scouting, fighting a horde, or building. Otherwise they're
 * **idle** (at the base, or on a visit with no horde alerted), which
 * recovers nothing, unless the player orders them to **rest** (somewhere
 * safe; see src/sim/rest.ts).
 */
export const SURVIVAL_RULES = {
  /** Hunger and thirst lost every turn, by everyone. */
  hungerPerTurn: 1,
  thirstPerTurn: 7,

  /** Stamina lost per turn while busy (on foot; see drivingStaminaCost). */
  busyStaminaCost: 5,
  /** Stamina lost per turn while travelling by vehicle (and so the experience earned). */
  drivingStaminaCost: 1,
  /** Fighting drains this many times the busy cost (and so earns that much more experience). */
  fightingStaminaMultiplier: 2,

  /**
   * While resting (an order; idle survivors get nothing): stamina gained per
   * turn. Resting does not ease stress (meals do: see the food items'
   * `relief`, and `stressWhenStaminaOverflows`).
   */
  restStaminaGain: 15,

  /** A meal's stamina that would go over the cap eases this much stress instead. */
  stressWhenStaminaOverflows: 1,

  /**
   * At the end of every turn, if any of health, stamina, hunger or thirst is
   * below this, the survivor gains `stressWhenLow` stress (once, however
   * many are low).
   */
  lowStatThreshold: 20,
  stressWhenLow: 1,
  /**
   * Discipline: a survivor at the base who would gain that stress is spared it,
   * with this chance per point of the best Intimidate among the others at the
   * base (at most `max`). Rolled from its own stream.
   */
  discipline: { chancePerPoint: 0.01, max: 0.4 },

  /**
   * Whenever hunger or thirst is at or below this, the survivor immediately
   * eats or drinks until it's above it, if they can: from their own
   * inventory first, then the base's if they're at the base.
   */
  eatAtOrBelow: 20,

  /**
   * Whenever health is below this, the survivor immediately uses medicine
   * (which heals health and trauma) until it's back to at least this. They
   * also use medicine when their trauma would otherwise kill them.
   */
  healBelow: 20,
} as const;
