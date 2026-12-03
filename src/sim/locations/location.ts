import type { CacheId, HordeTraitId, LocationTypeId, NpcAttitudeId, ZombieTierId } from '@/content';
import type { Human, InventoryStack } from '../humans';

/** Stable id of a generated location within a run, e.g. "w2-3" (week 2, slot 3). */
export type LocationId = string;

/**
 * A place outside the base that survivors can be sent to.
 *
 * Public details (name, distance, item categories, signs of survivors) are
 * always shown. Everything under `hidden` is only shown once `scouted`.
 * Item categories are not stored: they are worked out from the hidden items
 * with itemCategories(), so they can never disagree with them.
 */
export interface Location {
  id: LocationId;
  /** Its name. A special location is SPECIAL_LOCATION_RULES.unknownName until scouted. */
  name: string;
  /** What kind of place it is; null for a special location (see `cache`). */
  type: LocationTypeId | null;
  /**
   * Special locations only: the cache it is (src/content/locations/special.ts),
   * hidden like the rest until scouted. Missing for normal locations.
   */
  cache?: CacheId;
  /** Week number the location appeared (its loot and hordes follow that week's odds). */
  week: number;
  /**
   * The last turn anyone was going to, at or coming back from it (the turn it
   * appeared until then). LOCATION_RULES.refreshAfterDays after this, it's replaced.
   */
  touchedAtTurn: number;
  /** Turns to travel one way between the base and here (1–5). */
  distance: number;
  /** True once a scouting mission has revealed the hidden details. */
  scouted: boolean;
  hidden: {
    zombies: ZombieTierId;
    /** What sets this horde apart (see HORDE_TRAITS); missing or empty for none. Cleared with the horde. */
    traits?: HordeTraitId[];
    /** Items actually there. */
    items: InventoryStack[];
    /** Another survivor found here, if any. */
    npc: Npc | null;
  };
}

/** A normal (not special) location: always has a type. */
export type NormalLocation = Location & { type: LocationTypeId };

/** A non-player survivor at a location. */
export interface Npc {
  human: Human;
  attitude: NpcAttitudeId;
  /**
   * True once an offer to join is over without them joining: the player
   * turned a friendly one down, or a neutral one refused. Missing until then.
   */
  declined?: boolean;
}
