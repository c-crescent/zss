import { produce } from 'immer';
import { THUMBNAIL_RULES } from '@/content';
import { gameOverBlock } from './gameOver';
import type { HumanId } from './humans';
import type { GameState } from './state';

/**
 * Survivor thumbnails (instant, cosmetic): a survivor can show a small
 * picture by their name. The pictures (PNG data URLs, made by the UI) live in
 * `GameState.thumbnails`, a library any survivor can pick from. When it's
 * full, adding one drops the oldest picture nobody is using. The player can
 * also delete a picture from the library (removeThumbnail), which clears it
 * from every survivor showing it.
 */

const DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

/** Whether `url` is a PNG data URL small enough to keep. */
export const isThumbnail = (url: string) =>
  url.length <= THUMBNAIL_RULES.maxLength && DATA_URL.test(url);

/** Why `humanId` can't be given the picture `url` (or have it cleared, with null), or null if they can. */
export function canSetThumbnail(
  state: Pick<GameState, 'humans' | 'thumbnails'>,
  humanId: HumanId,
  url: string | null,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (human.thumbnail === url) return url ? 'Already that picture.' : 'No picture.';
  if (url === null) return null;
  if (!isThumbnail(url)) return 'Not a valid thumbnail.';
  if (state.thumbnails.includes(url)) return null;
  if (state.thumbnails.length < THUMBNAIL_RULES.libraryMax) return null;
  const used = new Set(state.humans.map((h) => h.thumbnail));
  return state.thumbnails.some((t) => !used.has(t))
    ? null
    : 'The picture library is full of pictures in use.';
}

/** Gives a survivor a picture, adding it to the library if new, or clears it (null). Unchanged if not allowed. */
export function setThumbnail(state: GameState, humanId: HumanId, url: string | null): GameState {
  if (canSetThumbnail(state, humanId, url)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    human.thumbnail = url;
    if (url === null || draft.thumbnails.includes(url)) return;
    if (draft.thumbnails.length >= THUMBNAIL_RULES.libraryMax) {
      const used = new Set(draft.humans.map((h) => h.thumbnail));
      const oldest = draft.thumbnails.findIndex((t) => !used.has(t));
      if (oldest >= 0) draft.thumbnails.splice(oldest, 1);
    }
    draft.thumbnails.push(url);
  });
}

/** Why the picture `url` can't be deleted from the library, or null if it can. */
export function canRemoveThumbnail(
  state: Pick<GameState, 'humans' | 'thumbnails'>,
  url: string,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  return state.thumbnails.includes(url) ? null : 'Not in the picture library.';
}

/** Deletes a picture from the library and from every survivor using it. Unchanged if not allowed. */
export function removeThumbnail(state: GameState, url: string): GameState {
  if (canRemoveThumbnail(state, url)) return state;
  return produce(state, (draft) => {
    draft.thumbnails = draft.thumbnails.filter((t) => t !== url);
    for (const human of draft.humans) if (human.thumbnail === url) human.thumbnail = null;
  });
}
