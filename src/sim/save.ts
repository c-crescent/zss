import { z } from 'zod';
import {
  ENDING_IDS,
  MILESTONES,
  STORY_EVENT_IDS,
  storyEventDef,
  THUMBNAIL_RULES,
  UNIQUE_ITEM_IDS,
  WEATHER_IDS,
  type EndingId,
  type ItemId,
  type StoryEventId,
  type WeatherId,
} from '@/content';
import { BaseStateSchema } from './base';
import { HumanSchema, InventorySchema } from './humans';
import { LocationSchema } from './locations';
import { MissionSchema } from './missions';
import { MIN_SUPPORTED_VERSION, runMigrations } from './migrations';
import type { GameState } from './state';
import { VICTORY } from './story';
import { isPngDataUrl } from './text';

/**
 * Save format. Saves are untrusted input (old versions, hand-edited files,
 * corrupted storage), so they are always validated before use.
 *
 * Bump SAVE_VERSION whenever:
 *   - GameState changes shape (also update GameStateSchema), or
 *   - generation changes what a new run starts with (e.g. starting
 *     relationships became random). Otherwise an old autosave that still
 *     passes validation keeps loading, and the change seems not to work.
 *
 * Every bump also adds MIGRATIONS[previous version] (migrations.ts) in the same commit, so
 * testers' saves carry over: `newRunsOnly(...)` when only new runs change, or a
 * function that upgrades the old JSON when the shape changed. The design,
 * and how far it's built, is in docs/save-migrations.md.
 */
export const SAVE_VERSION = 98; // 98: the answer to the winning story (GameState.story.ending). 97: story events (GameState.story.event and .told). 96: story milestones and the day-50 win (GameState.story). 95: the Parking Area is merged into the Storage Area (facility ids, Warehouse Package), repairs use Wood and Components only, Workshop crafting uses Machine and Electronic Parts only, so new runs differ. 94: GameState.upgradedFrom (the save version a run was upgraded from, for run reports). 93: starting packages made more distinct (Chef and Salt of the Earth materials), so a seed's starting base changes again. 92: starting packages built around their theme (cars, field guides, Dining Area, Clinic, more water), so a seed's starting base changes again. 91: starting packages tuned to Helping Hand (more materials, level 2 Garden and Well), so a seed's starting base changes again. 90: starting packages rebalanced (Fortress at level 1, extra materials for Scout, Wilderness, Chef and Lab Site), so a seed's starting base changes. 89: five kinds of weather (cold snap, storm, fog), never the same twice in a row (weather.lastKind), so a seed's weather changes. 88: GameState.baseAttacks records the attacks that arrived this turn (the balance harness measures with it). 87: raids have a type (ScheduledEvent.raiders, STREAMS.raiders) and a baseline 25% stronger, so a seed's raids change. 86: a failed scare makes the hostile survivor attack (Encounter.hostile),  random survivors have levels by week (generateHuman's week argument),  loot scales with the horde tier (ZombieTierDef.loot; the tier is rolled before the items),  Gas Cans found twice as often (findWeight 7.7, consumable maximum 3), so seeds give different location items. 85: locations refresh one by one (Location.touchedAtTurn, locationsMade), no weekly reroll. 84: horde traits (Location.hidden.traits), so seeds give locations traits. 83: survivor traits (Human.traits), so seeds give survivors traits and trait attribute changes. 82: more names (incl. hyphenated), so seeds name survivors differently. 81: Latrine & Showers (base.showeredAtTurn). 80: the Wilderness Package gives 6 of each. 79: the run journal (GameState.journal). 78: demolishing facilities (Construction.demolish). 77: the horde cycle starts on day 8 (EVENT_RULES.horde.startDay), so a seed's hordes move. 76: Infection.cleanAttempted, the Field Hospital always holds a Serum. 75: infection (Human.infection), Antibiotics rarer and treat infection instead of healing, Serum (cache-only), STREAMS.infection. 74: Hailstorm is now Bird of Prey (Tomahawk), hunger and thirst fall half as fast while equipped. 73: The Ferryman is now Red Rain (Flamethrower), heals 10 health each turn it fights. 72: Old Faithful is now Post-Trauma (Diamondback DB 15), +10 damage per trauma. 71: Thunderclap is now the 1st Amendment (+40 Intimidate), weapon skillBonus replaces stealthBonus. 70: Prototype Rifle is now Lyudmila (Sniper Rifle), +1 damage per 3 years of age. 69: Whisperwind is now Sharkha (Bow), +40 Stealth while equipped. 68: Red Harvest is now Ame-no-Nuboko (Spear), mends 20 durability a turn. 67: The Gravedigger is now Galatine (Longsword), double damage by day. 66: Last Rites is now Heaven’s Will (Tonkin), +20 Luck while equipped. 65: the Armory's unique chance scales from 50% (all left) to 10% (one left). 64: uniquesLooted (looted uniques never return). 63: 9 unique Tier 5 weapons, only from an Armory (10% each). 62: the Armory never holds Tier 1 (0:40:30:20:10). 61: special locations (Location.cache, type null), Tier 5 placeholder weapon, tier weights per weapon type. 60: weapon cap per location 4 (was 2). 59: caravans sell materials 10–30 at a time. 58: caravans bring 10–20 items, weighted by category and item. 57: survivor kits roll any weapon of their type, weighted by tier. 56: weapon tiers (tier per weapon, 4:3:2:1 when rolled), rebalanced weapons and crafting costs. 55: material cap per location 20 (was 10), food 4 (was 5). 54: location types reweighted (more consumables, materials). 53: Gas Cans and weapon supplies weighted in loot (about half of consumables). 52: old consumables replaced by skill items (one per skill). 51: materials rolled by find weight (Wood 5 : Components 3 : Parts 1 : 1). 50: Workshop crafting (base.crafting). 49: Water Bottles never spoil (no expiry). 48: joinedAtTurn and survivedTurns (time survived). 47: thumbnails are 32×32. 46: survivor thumbnails (Human.thumbnail, thumbnails). 45: five more starting packages, Garden up to level 3, Well up to level 2. 44: three Little X place names replaced. 43: 50 place names. 42: 15 location types. 41: the Training Area's trainee (base.traineeId). 40: 40: weather, and the watchtower's warnedUntilTurn. 39: 39: radio tower recruits (radioRecruit). 38: 38: Generator fuel and switch (base.generator). 37: 37: Static Defence replaces the base's own fortification and the Fortify job. 36: 36: weighted item categories per location type, weighted/guaranteed distances and hordes, item totals per category

const StoryEventIdSchema = z.enum(STORY_EVENT_IDS as [StoryEventId, ...StoryEventId[]]);

export const GameStateSchema = z.object({
  seed: z.string().min(1),
  rng: z.number().int().nonnegative(),
  turnsElapsed: z.number().int().nonnegative(),
  humans: z.array(HumanSchema),
  base: BaseStateSchema,
  baseInventory: InventorySchema,
  locations: z.array(LocationSchema),
  locationsMade: z.number().int().nonnegative(),
  missions: z.array(MissionSchema),
  log: z.array(
    z.object({
      turn: z.number().int().nonnegative(),
      message: z.string(),
      tone: z.enum(['info', 'success', 'warn', 'danger']),
      locationId: z.string().optional(),
    }),
  ),
  journal: z.array(
    z.object({
      turn: z.number().int().nonnegative(),
      action: z.string(),
      note: z.string(),
      refused: z.string().optional(),
    }),
  ),
  fallen: z.array(
    z.object({
      name: z.string(),
      turn: z.number().int().nonnegative(),
      cause: z.string(),
      place: z.string(),
      survivedTurns: z.number().int().nonnegative(),
    }),
  ),
  caravan: z
    .object({
      arrivedAtTurn: z.number().int().nonnegative(),
      leavesAtTurn: z.number().int().nonnegative(),
      stock: InventorySchema,
    })
    .nullable(),
  baseAttacks: z.array(
    z.object({
      kind: z.enum(['horde', 'raid']),
      strength: z.number().int().nonnegative(),
      wall: z.number().int().nonnegative(),
      fight: z.number().int().nonnegative(),
      defenders: z.number().int().nonnegative(),
      fell: z.boolean(),
    }),
  ),
  radioRecruit: HumanSchema.nullable(),
  thumbnails: z
    .array(
      z.string().refine((url) => isPngDataUrl(url, THUMBNAIL_RULES.maxLength), 'Not a PNG picture'),
    )
    .max(THUMBNAIL_RULES.libraryMax),
  weather: z.object({
    current: z
      .object({
        kind: z.enum(WEATHER_IDS as unknown as [WeatherId, ...WeatherId[]]),
        startedAtTurn: z.number().int().nonnegative(),
        endsAtTurn: z.number().int().nonnegative(),
      })
      .nullable(),
    lastKind: z.enum(WEATHER_IDS as unknown as [WeatherId, ...WeatherId[]]).nullable(),
    lastEndedAtTurn: z.number().int().nonnegative().nullable(),
  }),
  warnedUntilTurn: z.number().int().nonnegative(),
  uniquesLooted: z.array(z.enum(UNIQUE_ITEM_IDS as unknown as [ItemId, ...ItemId[]])),
  story: z.object({
    pending: z.enum([...MILESTONES.map((m) => m.story), VICTORY]).nullable(),
    wonAtTurn: z.number().int().nonnegative().nullable(),
    ending: z.enum(ENDING_IDS as [EndingId, ...EndingId[]]).nullable(),
    event: z
      .object({
        id: StoryEventIdSchema,
        turn: z.number().int().nonnegative(),
        changes: z.array(z.string()).nullable(),
      })
      .nullable(),
    told: z.array(
      z
        .object({
          id: StoryEventIdSchema,
          turn: z.number().int().nonnegative(),
          choice: z.string(),
          worked: z.boolean(),
          by: z.string().nullable(),
        })
        .refine((t) => Object.hasOwn(storyEventDef(t.id).choices, t.choice), 'Unknown choice'),
    ),
  }),
  upgradedFrom: z.number().int().nonnegative().nullable(),
}) as z.ZodType<GameState>;

export interface SaveFile {
  version: number;
  state: GameState;
}

export function serialize(state: GameState): string {
  const file: SaveFile = { version: SAVE_VERSION, state };
  return JSON.stringify(file);
}

/**
 * The version a save says it is, without loading it; null if the text isn't a
 * save at all. Persistence uses it to tell a save too old to upgrade from one
 * that is broken.
 */
export function readSaveVersion(json: string): number | null {
  try {
    const raw = z.object({ version: z.number().int() }).safeParse(JSON.parse(json));
    return raw.success ? raw.data.version : null;
  } catch {
    return null;
  }
}

/** A save after loading: the game, and what upgrading it did. */
export interface LoadedSave {
  state: GameState;
  /** The save's version before upgrading (SAVE_VERSION when no step ran). */
  from: number;
  /** True if any step was 'newRuns': the run started under older rules for new runs. */
  olderStart: boolean;
}

/**
 * Reads a save, upgrading it through MIGRATIONS (runMigrations) if it is older
 * than SAVE_VERSION, and validates the result. Throws if the save is
 * unreadable, newer than this build, older than MIN_SUPPORTED_VERSION, or a
 * step fails.
 */
export function loadSave(json: string): LoadedSave {
  const raw = z.object({ version: z.number().int(), state: z.unknown() }).parse(JSON.parse(json));
  if (raw.version > SAVE_VERSION) {
    throw new Error(`Save is from a newer version of the game (v${raw.version}).`);
  }
  if (raw.version < MIN_SUPPORTED_VERSION) {
    throw new Error(
      `Save version ${raw.version} is too old to upgrade (oldest is ${MIN_SUPPORTED_VERSION}).`,
    );
  }
  const { data, olderStart } = runMigrations(raw.state, raw.version, SAVE_VERSION);
  const state = GameStateSchema.parse(data);
  // Remember where the run came from; a run upgraded twice keeps the older version.
  if (raw.version < SAVE_VERSION && state.upgradedFrom === null) state.upgradedFrom = raw.version;
  return { state, from: raw.version, olderStart };
}

/** Reads a save (upgrading it if older), for callers that only need the game. */
export function deserialize(json: string): GameState {
  return loadSave(json).state;
}
