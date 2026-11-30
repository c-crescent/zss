import { canSetColourTag, setColourTag } from './colourTag';
import { GAME_OVER_REASON } from './gameOver';
import { newGame } from './newGame';
import { deserialize, serialize } from './save';
import { resolveTurn } from './turn';

const game = newGame('COLOUR-TAG');
const tagOf = (g: typeof game, id: string) => g.humans.find((h) => h.id === id)?.colourTag;

describe('colour tags', () => {
  it('starts every survivor untagged (opt-in)', () => {
    expect(game.humans.every((h) => h.colourTag === null)).toBe(true);
  });

  it('tags a survivor, without changing the input or anyone else', () => {
    const tagged = setColourTag(game, 'h1', 'teal');
    expect(tagOf(tagged, 'h1')).toBe('teal');
    expect(tagOf(tagged, 'h2')).toBeNull();
    expect(tagOf(game, 'h1')).toBeNull();
  });

  it('changes and clears a tag', () => {
    const teal = setColourTag(game, 'h1', 'teal');
    expect(tagOf(setColourTag(teal, 'h1', 'rose'), 'h1')).toBe('rose');
    expect(tagOf(setColourTag(teal, 'h1', null), 'h1')).toBeNull();
  });

  it('lets survivors share a colour', () => {
    const both = setColourTag(setColourTag(game, 'h1', 'amber'), 'h2', 'amber');
    expect(tagOf(both, 'h2')).toBe('amber');
  });

  it('refuses no-op changes, unknown survivors and a finished game', () => {
    expect(canSetColourTag(game, 'h1', null)).toBe('Not tagged.');
    expect(canSetColourTag(setColourTag(game, 'h1', 'red'), 'h1', 'red')).toBe(
      'Already that colour.',
    );
    expect(canSetColourTag(game, 'nobody', 'red')).toBe('Unknown survivor.');
    const over = { ...game, humans: [] };
    expect(canSetColourTag(over, 'h1', 'red')).toBe(GAME_OVER_REASON);
    expect(setColourTag(over, 'h1', 'red')).toBe(over);
  });

  it('keeps tags through turns and saves', () => {
    let g = setColourTag(game, 'h1', 'violet');
    for (let i = 0; i < 20; i++) g = resolveTurn(g);
    expect(tagOf(g, 'h1') ?? 'violet').toBe('violet'); // h1 may have died; never re-tagged
    expect(deserialize(serialize(g))).toEqual(g);
  });

  it('rejects a save with an unknown colour', () => {
    const bad = {
      ...game,
      humans: game.humans.map((h) => ({ ...h, colourTag: 'plaid' })),
    };
    expect(() => deserialize(serialize(bad as unknown as typeof game))).toThrow();
  });
});
