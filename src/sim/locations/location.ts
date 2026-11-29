import type { LocationTypeId, NpcAttitudeId, ZombieTierId } from '@/content';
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
  name: string;
  type: LocationTypeId;
  /** Week number the location appeared (it lasts that week). */
  week: number;
  /** Turns to travel one way between the base and here (1–5). */
  distance: number;
  /** True once a scouting mission has revealed the hidden details. */
  scouted: boolean;
  hidden: {
    zombies: ZombieTierId;
    /** Items actually there. */
    items: InventoryStack[];
    /** Another survivor found here, if any. */
    npc: Npc | null;
  };
}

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
