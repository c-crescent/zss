import { useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { THUMBNAIL_RULES, COLOUR_TAG_IDS, COLOUR_TAGS, type ColourTagId } from '@/content';
import { fullName, type Human } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { TAG_TEXT } from '../../colourTagClass';
import { pictureToThumbnail } from '../../thumbnail';
import { ChevronIcon } from './ChevronIcon';

/**
 * The "Customise survivor" button on a survivor's sheet: a chevron, empty until the player picks one of the
 * 20 colour tags for them (opt-in), then filled in that colour; or, once they
 * have a picture, that picture instead (never both). Clicking it
 * opens the colour grid, with "No tag" to clear it, and the survivor's
 * picture: choose one from the computer (shrunk to a small square and added to
 * the game's library) or reuse one already in the library.
 */
export function ColourTagPicker({ human }: { human: Human }) {
  const setColourTag = useGameStore((s) => s.setColourTag);
  const over = useGameOver();
  const tag = human.colourTag;
  const pick = (next: ColourTagId | null) => setColourTag(human.id, next);
  const library = useGameStore((s) => s.game.thumbnails);
  const setThumbnail = useGameStore((s) => s.setThumbnail);
  const removeThumbnail = useGameStore((s) => s.removeThumbnail);
  const fileInput = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const refused = setThumbnail(human.id, await pictureToThumbnail(file));
      setProblem(refused);
    } catch {
      setProblem('That file couldn’t be read as a supported picture (PNG, JPEG, GIF, WebP).');
    }
  };

  return (
    <>
      {/* Outside the popover so it survives the menu closing while the file dialog is open. */}
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif,image/bmp"
        hidden
        aria-label={`Picture file for ${fullName(human)}`}
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Popover.Root onOpenChange={(open) => open && setProblem(null)}>
        <Popover.Trigger asChild>
          <button
            type="button"
            disabled={over}
            aria-label={`Colour tag for ${fullName(human)}`}
            title="Customise survivor"
            className={`btn btn-icon btn-line ${tag ? TAG_TEXT[tag] : ''}`}
          >
            {human.thumbnail ? (
              <img
                src={human.thumbnail}
                alt=""
                width={THUMBNAIL_RULES.size}
                height={THUMBNAIL_RULES.size}
              />
            ) : (
              <ChevronIcon filled={tag !== null} />
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            align="start"
            sideOffset={4}
            aria-label={`Colour tags for ${fullName(human)}`}
            collisionPadding={8}
            className="menu max-h-(--radix-popover-content-available-height) p-3"
          >
            <div className="grid grid-cols-5 gap-1">
              {COLOUR_TAG_IDS.map((id) => (
                <Popover.Close asChild key={id}>
                  <button
                    type="button"
                    aria-label={COLOUR_TAGS[id].name}
                    aria-pressed={tag === id}
                    title={COLOUR_TAGS[id].name}
                    onClick={() => pick(id)}
                    className={`flex h-11 w-11 items-center justify-center hover:bg-hover ${TAG_TEXT[id]} ${
                      tag === id ? 'ring-2 ring-accent' : ''
                    }`}
                  >
                    <ChevronIcon filled />
                  </button>
                </Popover.Close>
              ))}
            </div>
            <Popover.Close asChild>
              <button
                type="button"
                disabled={tag === null}
                onClick={() => pick(null)}
                className="mt-2 btn btn-sm w-full btn-line"
              >
                No tag
              </button>
            </Popover.Close>

            <div className="mt-3 border-t border-hair pt-2">
              <p className="mb-1 text-muted">Picture</p>
              {library.length > 0 && (
                <ul className="mb-1 grid grid-cols-5 gap-1" aria-label="Saved pictures">
                  {library.map((url, i) => (
                    <li key={url} className="group relative flex justify-center">
                      <Popover.Close asChild>
                        <button
                          type="button"
                          aria-label={`Use saved picture ${i + 1}`}
                          aria-pressed={human.thumbnail === url}
                          onClick={() => setProblem(setThumbnail(human.id, url))}
                          className={`p-1 hover:bg-hover ${
                            human.thumbnail === url ? 'ring-2 ring-accent' : ''
                          }`}
                        >
                          <img
                            src={url}
                            alt=""
                            width={THUMBNAIL_RULES.size}
                            height={THUMBNAIL_RULES.size}
                          />
                        </button>
                      </Popover.Close>
                      <button
                        type="button"
                        aria-label={`Delete saved picture ${i + 1}`}
                        title="Delete from the library (survivors using it lose it)"
                        onClick={() => setProblem(removeThumbnail(url))}
                        className="absolute -top-1 -right-1 hidden h-5 w-5 items-center justify-center bg-blood leading-none text-blood-ink group-focus-within:flex group-hover:flex pointer-coarse:flex"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="btn btn-sm flex-1"
                >
                  Choose picture…
                </button>
                <button
                  type="button"
                  disabled={human.thumbnail === null}
                  onClick={() => setProblem(setThumbnail(human.id, null))}
                  className="btn btn-sm btn-line"
                >
                  No picture
                </button>
              </div>
              {problem && (
                <p role="alert" className="mt-1 max-w-60 text-sm text-warn">
                  {problem}
                </p>
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
