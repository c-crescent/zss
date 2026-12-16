import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { baseNews } from '../base/baseNews';
import { BasePanel } from '../base/BasePanel';

/** The base in the crew strip: its name and the one thing about it that matters now. Opens the base's sheet. */
export function BaseCard() {
  const game = useGameStore((s) => s.game);
  const [open, setOpen] = useState(false);
  const { text, alert, waiting } = baseNews(game);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        data-testid="location-base"
        onClick={() => setOpen(true)}
        className={`crew-home relative ${alert ? 'is-alert' : ''}`}
      >
        <span className="flex items-center gap-2 font-display text-lg max-[899px]:flex-col max-[899px]:gap-0 max-[899px]:text-base">
          <Icon name={alert ? 'skull' : 'home'} className="h-6 w-6" />
          <span className="max-w-40 truncate max-[899px]:max-w-16">{game.base.name}</span>
        </span>
        <span
          className={`block text-sm leading-tight max-[899px]:sr-only ${alert ? 'text-danger' : waiting ? 'text-warn' : 'text-muted'}`}
        >
          {text}
        </span>
        {/* Where the words don't fit, a mark says there's something to see. */}
        {(alert || waiting) && (
          <span
            aria-hidden
            className={`absolute top-1 right-1 grid h-5 w-5 place-items-center font-display text-sm min-[900px]:hidden ${alert ? 'bg-blood text-blood-ink' : 'bg-warn text-accent-ink'}`}
          >
            !
          </span>
        )}
      </button>
      <BasePanel open={open} onOpenChange={setOpen} />
    </>
  );
}
