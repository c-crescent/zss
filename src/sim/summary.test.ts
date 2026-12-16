import { newGame } from './newGame';
import { resolveTurn } from './turn';
import { summarizeRun } from './summary';

describe('run summary', () => {
  const game = newGame('SUMMARY');
  const fallen = [
    { name: 'A One', turn: 3, cause: 'Starved', place: 'Base', survivedTurns: 3 },
    {
      name: 'B Two',
      turn: 9,
      cause: 'Died of their wounds',
      place: 'Mill Creek Pharmacy',
      survivedTurns: 9,
    },
    {
      name: 'C Three',
      turn: 10,
      cause: 'Starved',
      place: 'Mill Creek Pharmacy',
      survivedTurns: 9,
    },
    { name: 'D Four', turn: 11, cause: 'Starved', place: 'Base', survivedTurns: 2 },
  ];
  const over = { ...game, humans: [], turnsElapsed: 11, fallen };

  it('counts what happened', () => {
    const s = summarizeRun(over);
    expect(s.seed).toBe('SUMMARY');
    expect(s.clock.day).toBe(3);
    expect(s.turns).toBe(11);
    expect(s.won).toBe(false);
    expect(s.alive).toBe(0);
    expect(s.survivorsLost).toBe(4);
    expect(s.firstToFall?.name).toBe('A One');
    expect(s.lastToFall?.name).toBe('D Four');
    // B Two and C Three both lasted 9 turns: the first to fall wins the tie.
    expect(s.longestLived?.name).toBe('B Two');
    expect(s.causes).toEqual([
      { cause: 'Starved', count: 3 },
      { cause: 'Died of their wounds', count: 1 },
    ]);
    // Two places tie on 2 deaths: the one that had a death first wins.
    expect(s.deadliestPlace).toEqual({ place: 'Base', count: 2 });
  });

  it('lists finished facilities with their levels', () => {
    const s = summarizeRun({
      ...over,
      base: {
        ...over.base,
        facilities: ['kitchen', 'well'],
        levels: { kitchen: 2 },
      },
    });
    expect(s.facilities).toEqual([
      { id: 'kitchen', level: 2 },
      { id: 'well', level: 1 },
    ]);
  });

  it('is empty-safe, and does not change the state', () => {
    const before = structuredClone(over);
    const none = summarizeRun({ ...game, fallen: [] });
    expect(none.firstToFall).toBeNull();
    expect(none.lastToFall).toBeNull();
    expect(none.longestLived).toBeNull();
    expect(none.deadliestPlace).toBeNull();
    expect(none.causes).toEqual([]);
    summarizeRun(over);
    expect(over).toEqual(before);
  });

  it('follows a real run to its end', () => {
    let g = game;
    for (let t = 0; t < 400 && g.humans.length > 0; t++) g = resolveTurn(g);
    const s = summarizeRun(g);
    expect(s.survivorsLost).toBe(g.fallen.length);
    expect(s.turns).toBe(g.turnsElapsed);
  });
});
