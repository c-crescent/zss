import * as Popover from '@radix-ui/react-popover';
import { COLOUR_TAG_IDS, COLOUR_TAGS, type ColourTagId } from '@/content';
import { fullName, type Human } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { TAG_TEXT } from '../../colourTagClass';
import { ChevronIcon } from './ChevronIcon';

/**
 * The chevron by a survivor's name: empty until the player picks one of the
 * 20 colour tags for them (opt-in), then filled in that colour. Clicking it
 * opens the colour grid, with "No tag" to clear it.
 */
export function ColourTagPicker({ human }: { human: Human }) {
  const setColourTag = useGameStore((s) => s.setColourTag);
  const over = useGameOver();
  const tag = human.colourTag;
  const pick = (next: ColourTagId | null) => setColourTag(human.id, next);

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          disabled={over}
          aria-label={`Colour tag for ${fullName(human)}`}
          title={tag ? `${COLOUR_TAGS[tag].name} tag` : 'Pick a colour tag'}
          className={`rounded p-0.5 hover:bg-raised disabled:cursor-not-allowed ${
            tag ? TAG_TEXT[tag] : 'text-faint hover:text-muted'
          }`}
        >
          <ChevronIcon filled={tag !== null} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={4}
          aria-label={`Colour tags for ${fullName(human)}`}
          className="z-50 rounded-lg border border-line bg-panel p-2 shadow-xl"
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
                  className={`flex h-7 w-7 items-center justify-center rounded hover:bg-raised ${TAG_TEXT[id]} ${
                    tag === id ? 'ring-1 ring-ink' : ''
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
              className="mt-2 w-full rounded px-2 py-0.5 text-xs text-muted hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
            >
              No tag
            </button>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
