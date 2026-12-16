import { MILESTONES, STORIES, WIN_DAY } from '@/content';
import {
  eventsBetween,
  hasWon,
  newGame,
  readStory,
  resolveTurn,
  storiesTold,
  type GameState,
} from '.';
import { deserialize, serialize } from './save';
import { sharedGame } from './testing';
import { getClock, TURNS_PER_DAY } from './time';

const dawnOf = (day: number) => (day - 1) * TURNS_PER_DAY;

/** The turn before `turn`, with a base no attack can break and everyone in good shape. */
function before(turn: number, seed = 'STORY'): GameState {
  const game = sharedGame(seed);
  return {
    ...game,
    turnsElapsed: turn - 1,
    base: { ...game.base, staticDefence: 1_000_000 },
  };
}

describe('milestones', () => {
  it('come every ten days, the last one the win', () => {
    expect(MILESTONES.map((m) => m.day)).toEqual([10, 20, 30, 40, 50]);
    expect(MILESTONES.at(-1)?.day).toBe(WIN_DAY);
  });

  it('each has its own story, with something to read', () => {
    expect(new Set(MILESTONES.map((m) => m.story)).size).toBe(MILESTONES.length);
    for (const { story } of MILESTONES) {
      const { title, paragraphs, button } = STORIES[story];
      expect(title && button).toBeTruthy();
      // The page has places for three captions (.story-caption in index.css).
      expect(paragraphs).toHaveLength(3);
      // StoryDialog keys paragraphs by their text.
      expect(new Set(paragraphs).size).toBe(paragraphs.length);
    }
  });

  it.each(MILESTONES)('day $day: its story waits from dawn', ({ day, story }) => {
    const early = resolveTurn(before(dawnOf(day) - 1));
    expect(early.story.pending).toBeNull();
    const dawn = resolveTurn(before(dawnOf(day)));
    expect(getClock(dawn.turnsElapsed)).toMatchObject({ day, slot: 'morning' });
    expect(dawn.story.pending).toBe(story);
    expect(hasWon(dawn)).toBe(day === WIN_DAY);
  });

  it('waits until read, through saving and further turns, and is told once', () => {
    const dawn = resolveTurn(before(dawnOf(10)));
    expect(deserialize(serialize(dawn)).story.pending).toBe('day10');
    expect(resolveTurn(dawn).story.pending).toBe('day10');
    const read = readStory(dawn);
    expect(read.story.pending).toBeNull();
    expect(dawn.story.pending).toBe('day10'); // the input is never changed
    expect(readStory(read)).toBe(read);
    expect(resolveTurn(read).story.pending).toBeNull();
  });

  it('changes nothing else about the turn', () => {
    const dawn = resolveTurn(before(dawnOf(10)));
    const read = readStory(dawn);
    expect({ ...resolveTurn(dawn), story: null }).toEqual({ ...resolveTurn(read), story: null });
  });
});

describe('the stories told so far', () => {
  const told = (turnsElapsed: number, alive = true) =>
    storiesTold({ turnsElapsed, humans: alive ? sharedGame('STORY').humans : [] });

  it('start with the opening, and grow at each milestone’s dawn', () => {
    expect(told(0)).toEqual(['intro']);
    expect(told(dawnOf(10) - 1)).toEqual(['intro']);
    expect(told(dawnOf(10))).toEqual(['intro', 'day10']);
    expect(told(dawnOf(35))).toEqual(['intro', 'day10', 'day20', 'day30']);
    expect(told(dawnOf(80))).toEqual(['intro', ...MILESTONES.map((m) => m.story)]);
  });

  it('leave out the one a group fell at the dawn of', () => {
    expect(told(dawnOf(20), false)).toEqual(['intro', 'day10']);
    expect(told(dawnOf(20) + 1, false)).toEqual(['intro', 'day10', 'day20']);
  });
});

describe('winning', () => {
  const WIN_TURN = dawnOf(WIN_DAY);

  it('is being alive at dawn on the win day, and is logged', () => {
    const won = resolveTurn(before(WIN_TURN));
    expect(won.story).toEqual({ pending: 'day50', wonAtTurn: WIN_TURN });
    expect(won.log.at(-1)).toMatchObject({ turn: WIN_TURN, tone: 'success' });
  });

  it('leads from its story to the victory screen, which is saved until closed', () => {
    const screen = readStory(resolveTurn(before(WIN_TURN)));
    expect(screen.story.pending).toBe('victory');
    expect(deserialize(serialize(screen)).story).toEqual(screen.story);
    expect(readStory(screen).story).toEqual({ pending: null, wonAtTurn: WIN_TURN });
  });

  it('stands when the run goes on and everyone dies', () => {
    let game = readStory(readStory(resolveTurn(before(WIN_TURN))));
    for (let t = 0; t < 400 && game.humans.length > 0; t++) game = resolveTurn(game);
    expect(game.humans).toHaveLength(0);
    expect(game.turnsElapsed).toBeGreaterThan(WIN_TURN);
    expect(game.story).toEqual({ pending: null, wonAtTurn: WIN_TURN });
  });

  it('is not given to a group that falls at that very dawn', () => {
    // A seed with an attack on the winning turn.
    const seed = Array.from({ length: 2000 }, (_, i) => `FALL-${i}`).find((s) =>
      eventsBetween(s, WIN_TURN, WIN_TURN).some((e) => e.kind === 'horde'),
    );
    if (!seed) throw new Error('No seed with an attack on the winning turn');
    const game = newGame(seed);
    const fell = resolveTurn({
      ...game,
      turnsElapsed: WIN_TURN - 1,
      base: { ...game.base, staticDefence: 0 },
    });
    expect(fell.turnsElapsed).toBe(WIN_TURN);
    expect(fell.humans).toHaveLength(0);
    expect(fell.story).toEqual({ pending: null, wonAtTurn: null });
  });
});
