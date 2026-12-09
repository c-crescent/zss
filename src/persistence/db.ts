import Dexie, { type EntityTable } from 'dexie';
import {
  deserialize,
  loadSave,
  MIN_SUPPORTED_VERSION,
  readSaveVersion,
  SAVE_VERSION,
  serialize,
  type GameState,
  type LoadedSave,
} from '@/sim';

/**
 * Browser storage for save slots, using IndexedDB through Dexie.
 * Data is stored as the serialized save string so that the format and its
 * migrations stay owned by src/sim/save.ts.
 */

interface SaveSlot {
  id: string;
  savedAt: number;
  turnsElapsed: number;
  data: string;
}

const db = new Dexie('zss') as Dexie & { saves: EntityTable<SaveSlot, 'id'> };
db.version(1).stores({ saves: 'id, savedAt' });

export const AUTOSAVE_SLOT = 'autosave';
/** A copy of the autosave from some minutes earlier, kept so one bad write or update can't cost the whole run. */
export const BACKUP_SLOT = 'autosave-backup';
/** The raw text of an autosave that could not be read, kept (never deleted by the game) so it can be exported. */
export const UNREADABLE_SLOT = 'autosave-unreadable';

/**
 * The autosave as it was before the game upgraded it to a newer save version
 * (docs/save-migrations.md). Overwritten by the next upgrade, never deleted by
 * the game: if an upgrade step turns out wrong, it can be fixed and run again
 * on the original.
 */
export const PRE_MIGRATION_SLOT = 'autosave-pre-migration';

/** The backup is refreshed from the autosave at most this often. */
export const BACKUP_EVERY_MS = 10 * 60 * 1000;

const readable = (data: string): boolean => {
  try {
    deserialize(data);
    return true;
  } catch {
    return false;
  }
};

export async function saveGame(slot: string, state: GameState): Promise<void> {
  const row: SaveSlot = {
    id: slot,
    savedAt: Date.now(),
    turnsElapsed: state.turnsElapsed,
    data: serialize(state),
  };
  if (slot !== AUTOSAVE_SLOT) {
    await db.saves.put(row);
    return;
  }
  await db.transaction('rw', db.saves, async () => {
    const [current, backup] = await Promise.all([db.saves.get(slot), db.saves.get(BACKUP_SLOT)]);
    // Roll the previous autosave into the backup, but only a readable one (an
    // unreadable save must never replace a good backup) and not on every turn
    // (or the backup would only ever be one turn old).
    if (
      current &&
      (!backup || current.savedAt - backup.savedAt >= BACKUP_EVERY_MS) &&
      readable(current.data)
    ) {
      await db.saves.put({ ...current, id: BACKUP_SLOT });
    }
    await db.saves.put(row);
  });
}

export async function loadGame(slot: string): Promise<GameState | null> {
  const row = await db.saves.get(slot);
  return row ? deserialize(row.data) : null;
}

export async function deleteSave(slot: string): Promise<void> {
  await db.saves.delete(slot);
}

/**
 * What loading the autosave turned up besides the game itself:
 * - `upgraded`: the autosave was from an older version and was carried over,
 *   and new runs start differently now (a 'newRuns' step ran). An upgrade that
 *   only changed the save's format says nothing.
 * - `backup`: the autosave couldn't be read, so the backup was loaded instead.
 * - `tooOld`: it was from a version too old to upgrade, and there was no usable backup.
 * - `unreadable`: it couldn't be read and there was no usable backup.
 * Whenever the autosave couldn't be read, it is kept (see `readUnreadableSave`).
 */
export type LoadNotice = 'upgraded' | 'backup' | 'tooOld' | 'unreadable';

export interface AutosaveLoad {
  state: GameState | null;
  notice: LoadNotice | null;
}

/**
 * Loads the autosave, upgrading it if it's from an older save version: the
 * original is kept in PRE_MIGRATION_SLOT and the upgraded game is saved at
 * once, so the upgrade runs only once. If the autosave can't be read, keeps
 * its raw text aside and falls back to the backup.
 */
export async function loadAutosaveWithRecovery(): Promise<AutosaveLoad> {
  const row = await db.saves.get(AUTOSAVE_SLOT);
  if (!row) return { state: null, notice: null };
  let loaded: LoadedSave | null = null;
  try {
    loaded = loadSave(row.data);
  } catch {
    await db.saves.put({ ...row, id: UNREADABLE_SLOT });
  }
  if (loaded) {
    if (loaded.from < SAVE_VERSION) {
      try {
        await db.saves.put({ ...row, id: PRE_MIGRATION_SLOT });
        await saveGame(AUTOSAVE_SLOT, loaded.state);
      } catch {
        // Storage failed, not the save: play on. The next autosave writes the
        // upgraded game; until then, loading upgrades the original again.
      }
    }
    return { state: loaded.state, notice: loaded.olderStart ? 'upgraded' : null };
  }
  const backup = await db.saves.get(BACKUP_SLOT);
  if (backup) {
    try {
      return { state: deserialize(backup.data), notice: 'backup' };
    } catch {
      // The backup is unreadable too; fall through.
    }
  }
  const version = readSaveVersion(row.data);
  const tooOld = version !== null && version < MIN_SUPPORTED_VERSION;
  return { state: null, notice: tooOld ? 'tooOld' : 'unreadable' };
}

/** The kept text of an unreadable autosave, for the player to export, or null. */
export async function readUnreadableSave(): Promise<{ data: string; savedAt: number } | null> {
  const row = await db.saves.get(UNREADABLE_SLOT);
  return row ? { data: row.data, savedAt: row.savedAt } : null;
}
