import { addLog, LOG_LIMIT, type LogEntry } from './log';
import { newGame } from './newGame';
import { resolveTurn } from './turn';

const entry = (n: number): LogEntry => ({ turn: n, message: `event ${n}`, tone: 'info' });

describe('addLog', () => {
  it('appends entries in order, oldest first', () => {
    const draft = { log: [] as LogEntry[] };
    addLog(draft, entry(1));
    addLog(draft, { ...entry(2), tone: 'danger', locationId: 'w1-0' });
    expect(draft.log).toEqual([entry(1), { ...entry(2), tone: 'danger', locationId: 'w1-0' }]);
  });

  it('keeps exactly LOG_LIMIT entries without dropping any', () => {
    const draft = { log: [] as LogEntry[] };
    for (let i = 0; i < LOG_LIMIT; i++) addLog(draft, entry(i));
    expect(draft.log).toHaveLength(LOG_LIMIT);
    expect(draft.log[0]).toEqual(entry(0));
  });

  it('drops the oldest past LOG_LIMIT, keeping the most recent 100', () => {
    expect(LOG_LIMIT).toBe(100);
    const draft = { log: [] as LogEntry[] };
    for (let i = 0; i < 250; i++) addLog(draft, entry(i));
    expect(draft.log).toHaveLength(LOG_LIMIT);
    expect(draft.log[0]).toEqual(entry(150));
    expect(draft.log.at(-1)).toEqual(entry(249));
    expect(draft.log.map((e) => e.turn)).toEqual(Array.from({ length: 100 }, (_, i) => 150 + i));
  });

  it('trims a log that was already over the limit (e.g. an old save) on the next add', () => {
    const draft = { log: Array.from({ length: 130 }, (_, i) => entry(i)) };
    addLog(draft, entry(130));
    expect(draft.log).toHaveLength(LOG_LIMIT);
    expect(draft.log[0]).toEqual(entry(31));
    expect(draft.log.at(-1)).toEqual(entry(130));
  });

  it('never grows past the limit over many turns of play, and stays in turn order', () => {
    const game = newGame('LOG-MANY');
    let state = { ...game, base: { ...game.base, staticDefence: 100_000 } };
    for (let i = 0; i < 400; i++) {
      state = resolveTurn(state);
      expect(state.log.length).toBeLessThanOrEqual(LOG_LIMIT);
    }
    const turns = state.log.map((e) => e.turn);
    expect(turns).toEqual([...turns].sort((a, b) => a - b));
  });
});
