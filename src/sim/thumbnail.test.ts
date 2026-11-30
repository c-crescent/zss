import { THUMBNAIL_RULES } from '@/content';
import { newGame } from './newGame';
import { deserialize, serialize } from './save';
import { resolveTurn } from './turn';
import {
  canRemoveThumbnail,
  canSetThumbnail,
  isThumbnail,
  removeThumbnail,
  setThumbnail,
} from './thumbnail';

const pic = (n: number) => `data:image/png;base64,iVBORw0KGgo${n}`;

describe('thumbnails', () => {
  const game = newGame('THUMBS');

  it('starts with no pictures', () => {
    expect(game.thumbnails).toEqual([]);
    expect(game.humans.every((h) => h.thumbnail === null)).toBe(true);
  });

  it('accepts only small PNG data URLs', () => {
    expect(isThumbnail(pic(1))).toBe(true);
    expect(isThumbnail('https://example.com/a.png')).toBe(false);
    expect(isThumbnail('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(isThumbnail('data:image/png;base64,AAAA')).toBe(false); // no PNG signature
    expect(isThumbnail('data:image/png;base64,iVBORw0KGgo" onerror="x')).toBe(false);
    expect(isThumbnail('javascript:alert(1)')).toBe(false);
    expect(isThumbnail('https://example.com/a.png')).toBe(false);
    expect(isThumbnail(`${pic(1)}${'A'.repeat(THUMBNAIL_RULES.maxLength)}`)).toBe(false);
    expect(canSetThumbnail(game, 'h1', 'nope')).toBe('Not a valid thumbnail.');
  });

  it('gives a survivor a picture, adds it to the library and clears it', () => {
    const a = setThumbnail(game, 'h1', pic(1));
    expect(a.humans[0]?.thumbnail).toBe(pic(1));
    expect(a.thumbnails).toEqual([pic(1)]);
    expect(canSetThumbnail(a, 'h1', pic(1))).toBe('Already that picture.');
    const b = setThumbnail(a, 'h2', pic(1)); // reuse: no duplicate
    expect(b.humans[1]?.thumbnail).toBe(pic(1));
    expect(b.thumbnails).toEqual([pic(1)]);
    const c = setThumbnail(b, 'h1', null);
    expect(c.humans[0]?.thumbnail).toBeNull();
    expect(c.thumbnails).toEqual([pic(1)]); // stays in the library
    expect(canSetThumbnail(c, 'h1', null)).toBe('No picture.');
    expect(canSetThumbnail(c, 'h9', pic(1))).toBe('Unknown survivor.');
    expect(game.humans[0]?.thumbnail).toBeNull(); // input untouched
  });

  it('deletes a picture from the library and from every survivor using it', () => {
    let g = setThumbnail(setThumbnail(game, 'h1', pic(1)), 'h2', pic(1));
    g = setThumbnail(g, 'h3', pic(2));
    const next = removeThumbnail(g, pic(1));
    expect(next.thumbnails).toEqual([pic(2)]);
    expect(next.humans.map((h) => h.thumbnail)).toEqual([null, null, pic(2)]);
    expect(canRemoveThumbnail(next, pic(1))).toBe('Not in the picture library.');
    expect(removeThumbnail(next, pic(1))).toBe(next);
    expect(g.thumbnails).toEqual([pic(1), pic(2)]); // input untouched
  });

  it('drops the oldest unused picture when the library is full', () => {
    let g = game;
    for (let i = 0; i < THUMBNAIL_RULES.libraryMax; i++) g = setThumbnail(g, 'h1', pic(i));
    expect(g.thumbnails).toHaveLength(THUMBNAIL_RULES.libraryMax);
    g = setThumbnail(g, 'h1', pic(99));
    expect(g.thumbnails).toHaveLength(THUMBNAIL_RULES.libraryMax);
    expect(g.thumbnails).not.toContain(pic(0));
    expect(g.thumbnails.at(-1)).toBe(pic(99));
  });

  it('survives saving and turns', () => {
    let g = setThumbnail(game, 'h1', pic(1));
    expect(deserialize(serialize(g))).toEqual(g);
    for (let t = 0; t < 5; t++) g = resolveTurn(g);
    expect(g.humans[0]?.thumbnail).toBe(pic(1));
    expect(g.thumbnails).toEqual([pic(1)]);
  });
});
