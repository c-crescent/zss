import { useState } from 'react';
import { Icon } from '../../art/Icon';
import { GuideDialog } from './GuideDialog';

/** The ? beside the game menu (on the narrowest phones beside the game's name, see .guide-button): opens the guide.
 * `inSheet`: in words, for a sheet's footer, where the header is covered. */
export function GuideButton({ inSheet = false }: { inSheet?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="How to play"
        title={inSheet ? undefined : 'How to play'}
        onClick={() => setOpen(true)}
        className={
          inSheet
            ? 'btn btn-line'
            : 'guide-button grid h-11 w-9 shrink-0 place-items-center text-ink hover:text-warn sm:w-11'
        }
      >
        {inSheet ? 'How to play' : <Icon name="help" className="h-7 w-7" />}
      </button>
      <GuideDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
