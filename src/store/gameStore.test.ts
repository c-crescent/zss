import 'fake-indexeddb/auto';
import { HUMAN_RULES } from '@/content';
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

  it('starts the run once a survivor has been picked from every round', () => {
    useGameStore.getState().beginRecruitment('STORE');
    for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
      const { recruit } = useGameStore.getState();
      const candidate = recruit?.rounds[recruit.picked.length]?.[0];
      if (!candidate) throw new Error('no candidate');
      useGameStore.getState().recruitSurvivor(candidate.id);
    }
    const { game, recruit } = useGameStore.getState();
    expect(recruit).toBeNull();
    expect(game.seed).toBe('STORE');
    expect(game.humans).toHaveLength(HUMAN_RULES.recruitment.rounds);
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
