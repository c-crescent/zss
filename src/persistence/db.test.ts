import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import {
  loadSave,
  MIN_SUPPORTED_VERSION,
  newGame,
  readSaveVersion,
  resolveTurn,
  SAVE_VERSION,
  serialize,
  type GameState,
} from '@/sim';
import {
  AUTOSAVE_SLOT,
  BACKUP_EVERY_MS,
  BACKUP_SLOT,
  PRE_MIGRATION_SLOT,
  UNREADABLE_SLOT,
  deleteSave,
  loadAutosaveWithRecovery,
  loadGame,
  readUnreadableSave,
  saveGame,
} from './db';

/** Writes raw text into a slot, bypassing serialize (to fake a bad or old save). */
async function putRaw(id: string, data: string, savedAt = Date.now()): Promise<void> {
  const db = new Dexie('zss');
  db.version(1).stores({ saves: 'id, savedAt' });
  await db.table('saves').put({ id, savedAt, turnsElapsed: 0, data });
  db.close();
}

/** The raw text stored in a slot, or null. */
async function getRaw(id: string): Promise<string | null> {
  const db = new Dexie('zss');
  db.version(1).stores({ saves: 'id, savedAt' });
  const row = (await db.table('saves').get(id)) as { data: string } | undefined;
  db.close();
  return row?.data ?? null;
}

/** A save of `state` as an older build would have written it. */
const saveAt = (version: number, state: GameState) => JSON.stringify({ version, state });

const clear = async () => {
  for (const id of [AUTOSAVE_SLOT, BACKUP_SLOT, UNREADABLE_SLOT, PRE_MIGRATION_SLOT]) {
    await deleteSave(id);
  }
};

describe('persistence', () => {
  beforeEach(clear);

  it('saves and loads a slot', async () => {
    const s = resolveTurn(newGame('TEST-3'));
    await saveGame('test', s);
    expect(await loadGame('test')).toEqual(s);
    await deleteSave('test');
    expect(await loadGame('test')).toBeNull();
  });
});

describe('autosave backup', () => {
  beforeEach(clear);

  it('keeps no backup from the first save, and does not roll one every turn', async () => {
    const a = newGame('BACKUP-A');
    await saveGame(AUTOSAVE_SLOT, a);
    expect(await loadGame(BACKUP_SLOT)).toBeNull();
    await saveGame(AUTOSAVE_SLOT, resolveTurn(a)); // the first autosave becomes the backup
    expect(await loadGame(BACKUP_SLOT)).toEqual(a);
    const c = resolveTurn(resolveTurn(a));
    await saveGame(AUTOSAVE_SLOT, c); // too soon: the backup stays
    expect(await loadGame(BACKUP_SLOT)).toEqual(a);
  });

  it('refreshes the backup once it is old enough', async () => {
    const a = newGame('BACKUP-B');
    const b = resolveTurn(a);
    await putRaw(BACKUP_SLOT, serialize(a), Date.now() - BACKUP_EVERY_MS - 1000);
    await putRaw(AUTOSAVE_SLOT, serialize(b));
    await saveGame(AUTOSAVE_SLOT, resolveTurn(b));
    expect(await loadGame(BACKUP_SLOT)).toEqual(b);
  });

  it('never replaces the backup with an unreadable autosave', async () => {
    const a = newGame('BACKUP-C');
    await putRaw(BACKUP_SLOT, serialize(a), Date.now() - BACKUP_EVERY_MS - 1000);
    await putRaw(AUTOSAVE_SLOT, '{"version":1,"state":{}}');
    await saveGame(AUTOSAVE_SLOT, resolveTurn(a));
    expect(await loadGame(BACKUP_SLOT)).toEqual(a);
  });
});

describe('loading the autosave with recovery', () => {
  beforeEach(clear);

  it('returns nothing, with no notice, when there is no save', async () => {
    expect(await loadAutosaveWithRecovery()).toEqual({ state: null, notice: null });
  });

  it('loads a good autosave without a notice', async () => {
    const s = resolveTurn(newGame('RECOVER-A'));
    await saveGame(AUTOSAVE_SLOT, s);
    expect(await loadAutosaveWithRecovery()).toEqual({ state: s, notice: null });
  });

  it('falls back to the backup, and keeps the unreadable save aside', async () => {
    const good = newGame('RECOVER-B');
    await putRaw(BACKUP_SLOT, serialize(good));
    await putRaw(AUTOSAVE_SLOT, '{"version":1,"state":{}}');
    expect(await loadAutosaveWithRecovery()).toEqual({ state: good, notice: 'backup' });
    expect((await readUnreadableSave())?.data).toBe('{"version":1,"state":{}}');
  });

  it('keeps the unreadable save and says so when there is no backup, even after a new game saves over it', async () => {
    await putRaw(AUTOSAVE_SLOT, 'not json at all');
    expect(await loadAutosaveWithRecovery()).toEqual({ state: null, notice: 'unreadable' });
    await saveGame(AUTOSAVE_SLOT, newGame('RECOVER-C')); // a fresh run overwrites the autosave
    expect((await readUnreadableSave())?.data).toBe('not json at all');
    expect(await loadGame(BACKUP_SLOT)).toBeNull();
  });

  it('upgrades an older autosave, keeps the original, and saves the upgrade at once', async () => {
    // Every step from MIN_SUPPORTED_VERSION so far only changes new runs, hence the notice.
    const s = resolveTurn(newGame('UPGRADE-A'));
    const old = saveAt(MIN_SUPPORTED_VERSION, s);
    await putRaw(AUTOSAVE_SLOT, old);
    expect(await loadAutosaveWithRecovery()).toEqual({
      state: { ...s, upgradedFrom: MIN_SUPPORTED_VERSION },
      notice: 'upgraded',
    });
    expect(await getRaw(PRE_MIGRATION_SLOT)).toBe(old);
    const now = await getRaw(AUTOSAVE_SLOT);
    expect(now && readSaveVersion(now)).toBe(SAVE_VERSION);
    expect(await readUnreadableSave()).toBeNull();
  });

  it('upgrades only once: the next load is quiet and keeps the first original', async () => {
    const s = newGame('UPGRADE-B');
    const old = saveAt(MIN_SUPPORTED_VERSION, s);
    await putRaw(AUTOSAVE_SLOT, old);
    await loadAutosaveWithRecovery();
    expect(await loadAutosaveWithRecovery()).toEqual({
      state: { ...s, upgradedFrom: MIN_SUPPORTED_VERSION },
      notice: null,
    });
    expect(await getRaw(PRE_MIGRATION_SLOT)).toBe(old);
  });

  it('upgrades an older backup when the autosave is unreadable', async () => {
    const good = newGame('UPGRADE-C');
    await putRaw(BACKUP_SLOT, saveAt(MIN_SUPPORTED_VERSION, good));
    await putRaw(AUTOSAVE_SLOT, 'not json at all');
    expect(await loadAutosaveWithRecovery()).toEqual({
      state: { ...good, upgradedFrom: MIN_SUPPORTED_VERSION },
      notice: 'backup',
    });
  });

  it('says nothing when the upgrade only changed the format', async () => {
    // Save version 93's step only adds a field. If a later step changes new
    // runs, a save from 93 passes through it too, and the notice is 'upgraded'
    // as loadSave's olderStart says; until then this checks the quiet case.
    const s = newGame('UPGRADE-F');
    const text = saveAt(93, s);
    await putRaw(AUTOSAVE_SLOT, text);
    const { olderStart } = loadSave(text);
    expect(await loadAutosaveWithRecovery()).toEqual({
      state: { ...s, upgradedFrom: 93 },
      notice: olderStart ? 'upgraded' : null,
    });
    expect(await getRaw(PRE_MIGRATION_SLOT)).toBe(text);
  });

  it('says a save too old to upgrade is too old, and keeps it', async () => {
    const tooOld = saveAt(MIN_SUPPORTED_VERSION - 1, newGame('UPGRADE-D'));
    await putRaw(AUTOSAVE_SLOT, tooOld);
    expect(await loadAutosaveWithRecovery()).toEqual({ state: null, notice: 'tooOld' });
    expect((await readUnreadableSave())?.data).toBe(tooOld);
    expect(await getRaw(PRE_MIGRATION_SLOT)).toBeNull();
  });

  it('prefers a good backup over a save too old to upgrade', async () => {
    const good = newGame('UPGRADE-E');
    await putRaw(BACKUP_SLOT, serialize(good));
    await putRaw(AUTOSAVE_SLOT, saveAt(MIN_SUPPORTED_VERSION - 1, newGame('UPGRADE-E')));
    expect(await loadAutosaveWithRecovery()).toEqual({ state: good, notice: 'backup' });
  });
});
