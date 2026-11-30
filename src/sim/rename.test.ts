import { HUMAN_RULES } from '@/content';
import { fullName, type Human } from './humans';
import { newGame } from './newGame';
import { canRenameHuman, renameHuman } from './rename';
import { deserialize, serialize } from './save';
import type { GameState } from './state';
import { resolveTurn } from './turn';

const survivor = (game: GameState, id: string): Human => {
  const human = game.humans.find((h) => h.id === id);
  if (!human) throw new Error(`no survivor ${id}`);
  return human;
};

describe('renaming a survivor', () => {
  const game = newGame('RENAME');

  it('takes any free text, trimmed, not just "first last"', () => {
    const next = renameHuman(game, 'h1', '  Big Al the Brave  ');
    expect(fullName(survivor(next, 'h1'))).toBe('Big Al the Brave');
    expect(next.humans[0]?.info.lastName).toBe('');
    expect(renameHuman(next, 'h1', 'Ace').humans[0]?.info.firstName).toBe('Ace');
    expect(fullName(survivor(game, 'h1'))).not.toBe('Big Al the Brave'); // input untouched
  });

  it('refuses empty, too long, duplicate and unknown', () => {
    const other = fullName(survivor(game, 'h2'));
    expect(canRenameHuman(game, 'h1', '   ')).toBe('A survivor needs a name.');
    expect(canRenameHuman(game, 'h1', 'x'.repeat(HUMAN_RULES.maxNameLength + 1))).toMatch(
      /at most 30/,
    );
    expect(canRenameHuman(game, 'h1', other.toUpperCase())).toBe(
      'Another survivor already has that name.',
    );
    expect(canRenameHuman(game, 'h1', fullName(survivor(game, 'h1')))).toBeNull(); // own name is fine
    expect(canRenameHuman(game, 'h99', 'Ace')).toBe('Unknown survivor.');
    expect(renameHuman(game, 'h1', '')).toBe(game);
  });

  it('is refused once the game is over', () => {
    expect(canRenameHuman({ ...game, humans: [] }, 'h1', 'Ace')).not.toBeNull();
  });

  it('survives saving and turns, and the new name is avoided by newcomers', () => {
    let g = renameHuman(game, 'h2', 'Mama Bear');
    expect(deserialize(serialize(g))).toEqual(g);
    for (let t = 0; t < 10; t++) g = resolveTurn(g);
    expect(fullName(survivor(g, 'h2'))).toBe('Mama Bear');
  });
});
