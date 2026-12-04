/**
 * BASE EVENTS
 *
 * Things that come to the base: caravans (traders), horde attacks (zombies)
 * and raids (hostile people). When each happens is rolled from the run's
 * seed (see src/sim/events/schedule.ts), so a seed always has the same
 * events. All numbers here are a first pass, to be tuned.
 *
 * Time is in days (4 turns each) unless it says turns.
 */
export const EVENT_RULES = {
  /** Caravans and horde attacks each come once in every period of this many days. */
  periodDays: 14,

  /** No horde attack or raid within this many days of a caravan's stay, or of each other. */
  spacingDays: 1,

  caravan: {
    /** How long a caravan stays at the base. */
    stayDays: 3,
    /** How many different items it brings to sell. */
    stock: { min: 10, max: 20 },
    /**
     * Weights: how likely each item it brings is to be of each category
     * (relative; a category it has run out of different items for drops
     * out). Within a category items are weighted as in location loot:
     * materials by `findWeight` (Wood most), consumables half fuel and
     * weapon supplies, weapons by tier (see src/sim/findWeight.ts).
     */
    categories: { material: 4, consumable: 4, weapon: 4, medicine: 3, food: 3, vehicle: 1 },
    /** How many of each (weapons and vehicles: always 1; materials: `materialQuantity`). */
    quantity: { min: 1, max: 5 },
    /** How many of each material: in bulk, since materials are what the base runs short of. */
    materialQuantity: { min: 10, max: 30 },
    /**
     * Each point of Barter (the best of everyone at the base) takes this much
     * off the caravan's asking price: 0.005 = 0.5% a point (Barter 40 → 20% off; the most, 100 → 50%).
     */
    barterDiscountPerPoint: 0.005,
    /**
     * Rare stock: when a caravan arrives, the best Barter at the base brings
     * one more rare item (a Tier 3 or 4 weapon, or from `serumBarter` a Serum)
     * for every `perPoints` points, up to `max`. They come on top of the usual stock.
     */
    rare: { perPoints: 20, max: 3, minWeaponTier: 3, serumBarter: 40 },
  },

  horde: {
    /** The horde cycle (one attack per `periodDays`) starts on this day: the first horde comes in week 2 or later. */
    startDay: 8,
    /** Taken off the base's fortification (Static Defence, then defenders) when it arrives (in the first week). */
    strength: { min: 50, max: 150 },
    /** Both ends of the strength grow by this much for every full week since the run began. */
    growthPerWeek: 100,
    /**
     * A breather in the middle weeks: starting after full week `afterWeek`, the
     * strength is held back `perWeek` more each full week for `weeks` weeks (weeks 3 to
     * 5 with the values below), then given back at the same rate over the next
     * `weeks`, so by week 8 it is back on the plain line.
     */
    breather: { afterWeek: 1, weeks: 3, perWeek: 40 },
    /**
     * After the breather, from the end of this week each full week adds
     * `perWeek` more on top of the plain growth. Kept gentle (was 60): a
     * steeper ramp turns the late loss curve into a cliff in week 6, past
     * what a typical base can hold, and threw the day-49 tail off its band.
     */
    ramp: { afterWeek: 3, perWeek: 40 },
  },

  raid: {
    /** Raids only happen from this day on. */
    startDay: 15,
    /** Raids are at least this many days apart (an earlier raid wins over a later one too close). */
    minGapDays: 3,
    /** Chance of a raid on any given day (unless it's too close to another event). */
    dailyChance: 0.19,
    /**
     * The baseline strength (the old 10–50 at 125%; 12.5 and 62.5 rounded up) taken off the
     * base's fortification (Static Defence, then defenders) when it arrives in the first week of raids.
     * The raiders' type (src/content/raiders.ts) scales it.
     */
    strength: { min: 13, max: 63 },
    /** Both ends of the strength grow by this much for every full week since raids started (`startDay`). */
    growthPerWeek: 25,
    /** From the end of this week of the run, raids grow by `lateGrowthPerWeek` more each full week (on top of `growthPerWeek`). */
    lateAfterWeek: 4,
    lateGrowthPerWeek: 50,
  },

  /** With this facility built, the base sees events coming this many turns ahead. */
  warning: { facility: 'watchtower', turnsAhead: 6 },
} as const;

/** Player-facing names for each kind of event. */
export const EVENT_KINDS = {
  caravan: { name: 'Caravan', icon: '🐫' },
  horde: { name: 'Horde attack', icon: '🧟' },
  raid: { name: 'Raid', icon: '🏴' },
} as const;

export type EventKindId = keyof typeof EVENT_KINDS;
