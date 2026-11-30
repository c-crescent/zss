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
    expect(game).toEqual(newGame('STORE', waiting?.picked, pkg));
  });

  it('starts a quick run with the first package on offer', () => {
    useGameStore.getState().startNewGame('QUICK');
    expect(useGameStore.getState().game).toEqual(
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
