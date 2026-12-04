import 'fake-indexeddb/auto';
import { HUMAN_RULES, STARTING_PACKAGE_IDS } from '@/content';
import { newGame, startingPackageOffer } from '@/sim';
import { AUTOSAVE_SLOT, deleteSave } from '@/persistence/db';
import { useGameStore } from './gameStore';

describe('starting the game', () => {
  beforeEach(async () => {
    await deleteSave(AUTOSAVE_SLOT);
  });

  it('opens the recruit flow on first launch, when there is no save', async () => {
    expect(useGameStore.getState().recruit).toBeNull();
    await useGameStore.getState().loadAutosave();
    const recruit = useGameStore.getState().recruit;
    expect(recruit?.rounds).toHaveLength(HUMAN_RULES.recruitment.rounds);
    expect(recruit?.picked).toEqual([]);
  });

  it('offers starting packages once every round is picked, and starts with the one chosen', () => {
    useGameStore.getState().beginRecruitment('STORE');
    for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
      const { recruit } = useGameStore.getState();
      const candidate = recruit?.rounds[recruit.picked.length]?.[0];
      if (!candidate) throw new Error('no candidate');
      useGameStore.getState().recruitSurvivor(candidate.id);
    }
    const waiting = useGameStore.getState().recruit;
    expect(waiting?.picked).toHaveLength(HUMAN_RULES.recruitment.rounds);
    expect(waiting?.packages).toEqual(startingPackageOffer('STORE'));
    const notOffered = STARTING_PACKAGE_IDS.find((id) => !waiting?.packages.includes(id));
    if (notOffered) useGameStore.getState().chooseStartingPackage(notOffered);
    expect(useGameStore.getState().recruit).not.toBeNull(); // only offered ones count

    const pkg = waiting?.packages[0];
    if (!pkg) throw new Error('no package');
    useGameStore.getState().chooseStartingPackage(pkg);
    const { game, recruit } = useGameStore.getState();
    expect(recruit).toBeNull();
    expect(game.seed).toBe('STORE');
    // The same run as the sim makes, plus the journal's first entry (see journal.test.ts).
    expect({ ...game, journal: [] }).toEqual(newGame('STORE', waiting?.picked, pkg));
    expect(game.journal).toHaveLength(1);
    expect(game.journal[0]).toMatchObject({ action: 'chooseStartingPackage', turn: 0 });
  });

  it('starts a quick run with the first package on offer', () => {
    useGameStore.getState().startNewGame('QUICK');
    expect({ ...useGameStore.getState().game, journal: [] }).toEqual(
      newGame('QUICK', undefined, startingPackageOffer('QUICK')[0]),
    );
  });

  it('ignores picks that are not in the current round', () => {
    useGameStore.getState().beginRecruitment('STORE');
    const later = useGameStore.getState().recruit?.rounds[1]?.[0];
    useGameStore.getState().recruitSurvivor(later?.id ?? '');
    expect(useGameStore.getState().recruit?.picked).toEqual([]);
  });
});

describe('game over', () => {
  beforeEach(() => {
    useGameStore.getState().startNewGame('OVER');
    useGameStore.setState((s) => ({ game: { ...s.game, humans: [] } }));
  });

  it('ends no more turns once everyone has died', () => {
    const before = useGameStore.getState().game;
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().game).toBe(before);
  });

  it('shows the popup again for a new run', () => {
    useGameStore.getState().setGameOverOpen(false);
    useGameStore.getState().startNewGame('AGAIN');
    expect(useGameStore.getState().gameOverOpen).toBe(true);
  });
});

describe('rest orders', () => {
  beforeEach(() => useGameStore.getState().startNewGame('RESTS'));

  it('queues an idle survivor to rest, and clears it when the turn ends', () => {
    expect(useGameStore.getState().setResting('h1', true)).toBeNull();
    expect(useGameStore.getState().rests).toEqual(['h1']);
    const before = useGameStore.getState().game.humans.find((h) => h.id === 'h1');
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().rests).toEqual([]);
    const after = useGameStore.getState().game.humans.find((h) => h.id === 'h1');
    expect(after?.stats.stress).toBeLessThanOrEqual(before?.stats.stress ?? 0);
  });

  it('cancels, and swaps with a mission order either way', () => {
    const { game } = useGameStore.getState();
    const locationId = game.locations[0]?.id ?? '';
    useGameStore.getState().setResting('h1', true);
    useGameStore.getState().setResting('h1', false);
    expect(useGameStore.getState().rests).toEqual([]);

    useGameStore.getState().assign('h1', locationId, 'visit');
    useGameStore.getState().setResting('h1', true);
    expect(useGameStore.getState().orders).toEqual([]);
    useGameStore.getState().assign('h1', locationId, 'visit');
    expect(useGameStore.getState().rests).toEqual([]);
  });

  it("drops a survivor's queued orders and rest when they are exiled", () => {
    const locationId = useGameStore.getState().game.locations[0]?.id ?? '';
    useGameStore.getState().assign('h1', locationId, 'visit');
    useGameStore.getState().setResting('h2', true);
    useGameStore.getState().exileHuman('h1');
    useGameStore.getState().exileHuman('h2');
    expect(useGameStore.getState().orders).toEqual([]);
    expect(useGameStore.getState().rests).toEqual([]);
  });

  it('takes a survivor off resting when they start a job at the base', () => {
    useGameStore.getState().setResting('h1', true);
    useGameStore.getState().build('garden');
    expect(useGameStore.getState().setBuilder('garden', 'h1')).toBeNull();
    expect(useGameStore.getState().rests).toEqual([]);
    expect(useGameStore.getState().setResting('h1', true)).toMatch(/building/);
  });
});

describe('auto-rest', () => {
  beforeEach(() => useGameStore.getState().startNewGame('AUTO'));
  afterEach(() => useGameStore.getState().setAutoRest(false));

  it('rests every idle survivor at End turn only when on', () => {
    const tire = () => {
      const g = useGameStore.getState().game;
      useGameStore.setState({
        game: { ...g, humans: g.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 30 } })) },
      });
    };
    tire();
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().game.humans.every((h) => h.stats.stamina === 30)).toBe(true);
    useGameStore.getState().setAutoRest(true);
    tire();
    useGameStore.getState().endTurn();
    expect(useGameStore.getState().game.humans.every((h) => h.stats.stamina > 30)).toBe(true);
    expect(useGameStore.getState().rests).toEqual([]);
  });
});

describe('an unreadable autosave', () => {
  it('starts a fresh run and sets a notice instead of failing silently', async () => {
    const { saveGame, deleteSave, BACKUP_SLOT } = await import('@/persistence/db');
    await saveGame(AUTOSAVE_SLOT, newGame('BROKEN'));
    await deleteSave(BACKUP_SLOT); // an earlier test's autosave may have rolled into it
    const Dexie = (await import('dexie')).default;
    const db = new Dexie('zss');
    db.version(1).stores({ saves: 'id, savedAt' });
    await db.table('saves').put({ id: AUTOSAVE_SLOT, savedAt: 1, turnsElapsed: 0, data: '{}' });
    db.close();
    useGameStore.setState({ saveNotice: null, recruit: null });
    await useGameStore.getState().loadAutosave();
    expect(useGameStore.getState().saveNotice).toBe('unreadable');
    await deleteSave(AUTOSAVE_SLOT);
  });
});
