import 'fake-indexeddb/auto';
import { FACILITIES, FACILITY_IDS, type FacilityId } from '@/content';
import { JOURNAL_LIMIT, canBuild, recordJournal } from '@/sim';
import { useGameStore } from './gameStore';

const state = () => useGameStore.getState();
const journal = () => state().game.journal;
/** A facility this run hasn't built and can build right now. */
const buildable = (): FacilityId => {
  const id = FACILITY_IDS.find((f) => canBuild(state().game, f) === null);
  if (!id) throw new Error('nothing to build');
  return id;
};

describe('run journal', () => {
  beforeEach(() => {
    state().startNewGame('JOURNAL');
  });

  it('starts with the run itself', () => {
    expect(journal()).toEqual([{ turn: 0, action: 'startNewGame', note: 'Starts a run' }]);
  });

  it('records what the player did, in words, with the turn it happened', () => {
    const id = buildable();
    const name = FACILITIES[id].name;
    state().build(id);
    const entry = journal().at(-1);
    expect(entry).toEqual({ turn: 0, action: 'build', note: `Starts building the ${name}` });
    const first = state().game.humans[0];
    if (!first) throw new Error('no survivors');
    expect(state().setBuilder(id, first.id)).toBeNull();
    expect(journal().at(-1)?.note).toBe(`${first.info.firstName} works on the ${name}`);
  });

  it('records a refusal with its reason, and nothing for a silent no-op', () => {
    const before = journal().length;
    const id = buildable();
    const reason = state().upgrade(id); // not built
    expect(reason).toBe(`${FACILITIES[id].name} isn't built.`);
    expect(journal().at(-1)).toMatchObject({ action: 'upgrade', refused: reason });
    expect(journal()).toHaveLength(before + 1);
    // Building twice: the second does nothing and is refused silently.
    state().build(id);
    const afterBuild = journal().length;
    state().build(id);
    expect(journal()).toHaveLength(afterBuild);
  });

  it('writes the orders into the end-turn entry, as the turn ends', () => {
    state().endTurn();
    expect(journal().at(-1)).toEqual({
      turn: 0,
      action: 'endTurn',
      note: 'Ends the turn with no orders',
    });
    expect(state().game.turnsElapsed).toBe(1);

    const first = state().game.humans[0];
    if (!first) throw new Error('no survivors');
    state().setResting(first.id, true);
    state().endTurn();
    expect(journal().at(-1)).toMatchObject({
      turn: 1,
      note: `Ends the turn: rest: ${first.info.firstName}`,
    });
  });

  it('does not record cosmetic or unrecorded actions', () => {
    const before = journal().length;
    const first = state().game.humans[0];
    if (!first) throw new Error('no survivors');
    state().setColourTag(first.id, 'red');
    state().setResting(first.id, true);
    expect(journal()).toHaveLength(before);
  });

  it('keeps only the last JOURNAL_LIMIT entries', () => {
    let game = state().game;
    for (let i = 0; i < JOURNAL_LIMIT + 10; i++) {
      game = recordJournal(game, { turn: i, action: 'x', note: `n${i}` });
    }
    expect(game.journal).toHaveLength(JOURNAL_LIMIT);
    expect(game.journal.at(-1)?.note).toBe(`n${JOURNAL_LIMIT + 9}`);
    expect(game.journal[0]?.note).toBe('n10');
  });
});
