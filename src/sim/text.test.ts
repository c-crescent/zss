import { cleanText, isPngDataUrl, MAX_SEED_LENGTH } from './text';
import { canRenameBase, renameBase } from './base';
import { canRenameHuman, renameHuman } from './rename';
import { fullName, type Human } from './humans';
import { newGame } from './newGame';
import { deserialize, serialize } from './save';
import { normalizeSeed } from './seed';
import type { GameState } from './state';

describe('cleanText', () => {
  it('removes control, zero-width and direction-changing characters', () => {
    expect(cleanText('Al\u0000ex\n')).toBe('Alex');
    expect(cleanText('Jo\u200Bhn')).toBe('John'); // zero-width space
    expect(cleanText('\u202Egnirts')).toBe('gnirts'); // right-to-left override
    expect(cleanText('a\u2028b\u2029c')).toBe('abc');
    expect(cleanText('x\uE000y')).toBe('xy'); // private use
  });

  it('collapses whitespace, trims, normalises, and is idempotent', () => {
    expect(cleanText('  Big \t  Al \n the   Brave ')).toBe('Big Al the Brave');
    expect(cleanText('e\u0301')).toBe('é'); // é composed
    for (const s of ['<b>x</b>', 'a  b', '\u202Eab', 'José']) {
      expect(cleanText(cleanText(s))).toBe(cleanText(s));
    }
  });

  it('keeps markup-looking text as plain text (React escapes it when drawn)', () => {
    expect(cleanText('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
  });

  it('keeps ordinary international names', () => {
    for (const n of ['José Núñez', "O'Neil-Smith", 'Zoë', '李雷', 'Åsa']) {
      expect(cleanText(n)).toBe(n);
    }
  });
});

describe('names are cleaned everywhere they are set', () => {
  const game = newGame('TEXT');

  it('survivor names', () => {
    const next = renameHuman(game, 'h1', ' A\u202Eb\u200B\nc  d ');
    const human = next.humans.find((h) => h.id === 'h1');
    expect(human && fullName(human)).toBe('Abc d');
    expect(canRenameHuman(game, 'h1', '\u200B \n')).toBe('A survivor needs a name.');
  });

  it('a hidden character cannot be used to copy another survivor’s name', () => {
    const other = game.humans[1];
    if (!other) throw new Error('no survivor');
    const name = fullName(other);
    expect(canRenameHuman(game, 'h1', `${name.slice(0, 2)}\u200B${name.slice(2)}`)).toBe(
      'Another survivor already has that name.',
    );
  });

  it('the base name', () => {
    expect(renameBase(game, 'Fort\u202E\n  Knox').base.name).toBe('Fort Knox');
    expect(canRenameBase(game, '\u0000\u200B')).toBe('The base needs a name.');
  });

  it('seeds', () => {
    expect(normalizeSeed(' k7m2\u200B-qx9d\n')).toBe('K7M2-QX9D');
    expect(normalizeSeed('a'.repeat(500))).toHaveLength(MAX_SEED_LENGTH);
  });
});

describe('saves are validated like input', () => {
  const game = newGame('TEXT-SAVE');
  /** The game saved after `edit` changed a copy of it, as a save file's text. */
  const tampered = (edit: (state: GameState) => void) => {
    const copy: GameState = structuredClone(game);
    edit(copy);
    return serialize(copy);
  };
  const first = (g: GameState): Human => {
    const human = g.humans[0];
    if (!human) throw new Error('no survivor');
    return human;
  };

  it('every generated name already passes the check', () => {
    expect(deserialize(serialize(game))).toEqual(game);
    for (let i = 0; i < 30; i++) {
      const g = newGame(`NAMES-${i}`);
      expect(deserialize(serialize(g))).toEqual(g);
    }
  });

  it('rejects unsafe or oversized names', () => {
    expect(() => deserialize(tampered((g) => void (g.base.name = 'Evil\u202Ename')))).toThrow();
    expect(() => deserialize(tampered((g) => void (g.base.name = 'x'.repeat(500))))).toThrow();
    expect(() => deserialize(tampered((g) => void (first(g).info.firstName = 'a\nb')))).toThrow();
    expect(() =>
      deserialize(tampered((g) => void (first(g).info.lastName = 'z'.repeat(500)))),
    ).toThrow();
  });

  it('rejects pictures that are not inline PNGs', () => {
    expect(() =>
      deserialize(tampered((g) => void (first(g).thumbnail = 'https://evil.example/t.png'))),
    ).toThrow();
    expect(() =>
      deserialize(tampered((g) => void (g.thumbnails = ['javascript:alert(1)']))),
    ).toThrow();
    const ok = 'data:image/png;base64,iVBORw0KGgoAAAA';
    expect(isPngDataUrl(ok, 100)).toBe(true);
    expect(() => deserialize(tampered((g) => void (g.thumbnails = [ok])))).not.toThrow();
  });
});
