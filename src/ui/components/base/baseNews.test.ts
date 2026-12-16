import { EVENT_KINDS } from '@/content';
import { eventsBetween, newGame, type GameState } from '@/sim';
import { baseNews } from './baseNews';

const SEED = 'BASE-NEWS';
const quiet: GameState = { ...newGame(SEED), caravan: null };
const kitchen = { facility: 'kitchen', toLevel: 1, workDone: 0, spent: {} } as const;

describe('baseNews', () => {
  it('is quiet when nothing is going on', () => {
    expect(baseNews(quiet)).toEqual({ text: 'All quiet', alert: false, waiting: false });
  });

  it('puts what is at the gate before the work inside', () => {
    const game: GameState = {
      ...quiet,
      caravan: { arrivedAtTurn: 0, leavesAtTurn: 4, stock: [] },
      base: { ...quiet.base, construction: [{ ...kitchen, builderId: null }] },
    };
    expect(baseNews(game)).toMatchObject({ text: 'A caravan is here', waiting: true });
    expect(baseNews({ ...game, caravan: null })).toMatchObject({
      text: 'Kitchen needs a builder',
      waiting: true,
    });
  });

  it('puts a threat the watchtower sees before everything', () => {
    const threat = eventsBetween(SEED, 3, 400).find((e) => e.kind !== 'caravan');
    if (!threat) throw new Error('no threats scheduled');
    const news = baseNews({
      ...quiet,
      turnsElapsed: threat.turn - 1,
      caravan: { arrivedAtTurn: 0, leavesAtTurn: threat.turn + 4, stock: [] },
      base: { ...quiet.base, facilities: ['watchtower'] },
    });
    expect(news.alert).toBe(true);
    expect(news.text).toBe(`${EVENT_KINDS[threat.kind].name} in 6 hours`);
  });
});
