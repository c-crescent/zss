import type { ItemId } from '@/content';
import type { BaseState } from './base';
import type { Human, InventoryStack } from './humans';
import type { Location } from './locations';
import type { FallenSurvivor } from './deaths';
import type { BaseAttack, Caravan } from './events';
import type { JournalEntry } from './journal';
import type { LogEntry } from './log';
import type { Mission } from './missions';
import type { StoryState } from './story';
import type { WeatherState } from './weather';

/**
 * The complete game state. Rules for anything stored here:
 *  - Plain data only (no classes, functions, Dates, Maps), so it can be
 *    saved as JSON and compared in tests.
 *  - Store facts, not things derived from them (e.g. store turnsElapsed,
 *    derive day and time slot with getClock(); store missions, derive where
 *    each survivor is with whereabouts()).
 *  - If you add or rename a field, update GameStateSchema and bump
 *    SAVE_VERSION in save.ts, with a migration (docs/save-migrations.md).
 */
export interface GameState {
  /** The run's public seed, e.g. "K7M2-QX9D". See seed.ts. */
  seed: string;
  /** Current state of the turn-by-turn random stream; see rng.ts. */
  rng: number;
  /** Turns played since the game started. 0 = day 1, morning. See time.ts. */
  turnsElapsed: number;
  /** The player's survivors, in roster order. Everyone not on a mission is at the base. */
  humans: Human[];
  /** The base's properties: survivor slots, fortification, facilities. */
  base: BaseState;
  /** Items stored at the base. */
  baseInventory: InventoryStack[];
  /** The locations on the map (see locations/refresh.ts). */
  locations: Location[];
  /** Normal locations made this run, the starting ones included: numbers the next one's id. */
  locationsMade: number;
  /** Missions under way. */
  missions: Mission[];
  /** Recent notable events, oldest first (see log.ts). */
  log: LogEntry[];
  /** What the player did, oldest first, for reviewing a run (see journal.ts). */
  journal: JournalEntry[];
  /** Survivors who have died this run, in order. */
  fallen: FallenSurvivor[];
  /** A caravan at the base right now, or null (see events/run.ts). */
  caravan: Caravan | null;
  /**
   * The attacks that arrived this turn, with the numbers the attack used
   * (see events/run.ts): cleared and refilled each turn, so it is empty
   * after a quiet turn. The balance harness measures with it.
   */
  baseAttacks: BaseAttack[];
  /** A survivor waiting at the gate, brought by the radio tower or a story event, for an answer, or null (see base/radio.ts). */
  radioRecruit: Human | null;
  /** The pictures survivors can show by their name (see thumbnail.ts), oldest first. */
  thumbnails: string[];
  /** The weather now, and when the last one ended (see weather.ts). */
  weather: WeatherState;
  /**
   * The latest turn whose base events the watchtower has already warned of
   * (so each is warned of once, however far it sees; see events/run.ts).
   */
  warnedUntilTurn: number;
  /**
   * Unique weapons (Tier 5) a survivor has looted this run, in order: they
   * never turn up again, wherever they end up (see uniques.ts).
   */
  uniquesLooted: ItemId[];
  /** The milestone story waiting to be read, and when the run was won (see story.ts). */
  story: StoryState;
  /**
   * The oldest save version this run was loaded from and upgraded
   * (docs/save-migrations.md), or null if it never needed upgrading. Set by
   * loadSave; shown in run reports, so a bug report says the run was carried over.
   */
  upgradedFrom: number | null;
}
