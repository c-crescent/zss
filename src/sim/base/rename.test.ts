import { BASE, BASE_RULES } from '@/content';
import { removeDead } from '../deaths';
import { GAME_OVER_REASON } from '../gameOver';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import { resolveTurn } from '../turn';
import { canRenameBase, renameBase } from './rename';

describe('renaming the base', () => {
  it('starts with the default name', () => {
    expect(newGame('RENAME').base.name).toBe(BASE.name);
  });

  it('renames the base, trimming spaces, without changing the input', () => {
    const game = newGame('RENAME');
    const renamed = renameBase(game, '  Fort Hope  ');
    expect(renamed.base.name).toBe('Fort Hope');
    expect(game.base.name).toBe(BASE.name);
  });

  it('allows exactly the maximum length', () => {
    const name = 'x'.repeat(BASE_RULES.maxNameLength);
    expect(canRenameBase(newGame('RENAME'), name)).toBeNull();
    expect(renameBase(newGame('RENAME'), name).base.name).toBe(name);
  });

  it('refuses a name that is too long, and leaves the base as it was', () => {
    const game = newGame('RENAME');
    const name = 'x'.repeat(BASE_RULES.maxNameLength + 1);
    expect(canRenameBase(game, name)).toMatch(/at most 30 characters/);
    expect(renameBase(game, name)).toBe(game);
  });

  it('measures the length after trimming', () => {
    const name = ` ${'x'.repeat(BASE_RULES.maxNameLength)} `;
    expect(canRenameBase(newGame('RENAME'), name)).toBeNull();
  });

  it('refuses an empty or blank name', () => {
    const game = newGame('RENAME');
    expect(canRenameBase(game, '')).toBe('The base needs a name.');
    expect(canRenameBase(game, '   ')).toBe('The base needs a name.');
    expect(renameBase(game, '   ')).toBe(game);
  });

  it('is refused once the game is over', () => {
    const over = { ...newGame('RENAME'), humans: [] };
    expect(canRenameBase(over, 'Fort Hope')).toBe(GAME_OVER_REASON);
    expect(renameBase(over, 'Fort Hope')).toBe(over);
  });

  it('keeps the name through turns and saves', () => {
    let game = renameBase(newGame('RENAME'), 'Fort Hope');
    for (let i = 0; i < 20; i++) game = resolveTurn(game);
    expect(game.base.name).toBe('Fort Hope');
    expect(deserialize(serialize(game)).base.name).toBe('Fort Hope');
  });

  it('rejects a save whose base name is blank or too long', () => {
    const game = newGame('RENAME');
    const withName = (name: string) => serialize({ ...game, base: { ...game.base, name } });
    expect(() => deserialize(withName(''))).toThrow();
    expect(() => deserialize(withName('x'.repeat(BASE_RULES.maxNameLength + 1)))).toThrow();
  });

  it('names the base where survivors die there', () => {
    const game = renameBase(newGame('RENAME'), 'Fort Hope');
    const [first] = game.humans;
    if (!first) throw new Error('no survivors');
    // A copy to mutate, like resolveTurn's draft.
    const dying = structuredClone({
      ...game,
      humans: game.humans.map((h) =>
        h.id === first.id ? { ...h, stats: { ...h.stats, health: 0 } } : h,
      ),
    });
    removeDead(dying);
    expect(dying.fallen.at(-1)?.place).toBe('Fort Hope');
  });
});
