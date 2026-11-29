import Dexie, { type EntityTable } from 'dexie';
import { deserialize, serialize, type GameState } from '@/sim';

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

export async function saveGame(slot: string, state: GameState): Promise<void> {
  await db.saves.put({
    id: slot,
    savedAt: Date.now(),
    turnsElapsed: state.turnsElapsed,
    data: serialize(state),
  });
}

export async function loadGame(slot: string): Promise<GameState | null> {
  const row = await db.saves.get(slot);
  return row ? deserialize(row.data) : null;
}

export async function deleteSave(slot: string): Promise<void> {
  await db.saves.delete(slot);
}
