import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { runReportFileName, runReportJson } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { APP_VERSION } from '../version';
import { ChangelogDialog } from './ChangelogDialog';
import { NewGameDialog } from './NewGameDialog';

const ITEM =
  'cursor-pointer rounded px-2 py-1.5 outline-none data-highlighted:bg-accent data-highlighted:text-accent-ink';

/**
 * The cog menu next to the clock: New game, the Auto-Rest setting, and
 * below it the run's seed (click to copy it for sharing) Export logs
 * (downloads a report of the run), What's new (the changelog), and the game's version at the bottom.
 */
export function GameMenu() {
  const seed = useGameStore((s) => s.game.seed);
  const autoRest = useGameStore((s) => s.autoRest);
  const setAutoRest = useGameStore((s) => s.setAutoRest);
  const [copied, setCopied] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  // Bumped each time New game opens, so the dialog starts fresh.
  const [dialogKey, setDialogKey] = useState(0);

  /** Downloads a report of the run (seed, log and state) as a JSON file, to send for review. */
  const exportReport = () => {
    const game = useGameStore.getState().game;
    const blob = new Blob([runReportJson(game, new Date().toISOString(), APP_VERSION)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = runReportFileName(game);
    link.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(seed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the seed is still shown.
    }
  };

  return (
    <>
      <DropdownMenu.Root onOpenChange={(open) => open && setCopied(false)}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Game menu"
            className="rounded p-1.5 text-muted hover:bg-raised hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              {/* Cog */}
              <path
                d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            sideOffset={6}
            align="start"
            className="z-50 min-w-56 rounded border border-line bg-raised p-1 text-sm shadow-lg shadow-scrim/40"
          >
            <DropdownMenu.Item
              className={ITEM}
              onSelect={() => {
                setDialogKey((k) => k + 1);
                setNewGameOpen(true);
              }}
            >
              New game…
            </DropdownMenu.Item>
            <DropdownMenu.CheckboxItem
              className={`${ITEM} flex items-center gap-2`}
              checked={autoRest}
              onCheckedChange={setAutoRest}
              // Stay open, so the player sees the box tick.
              onSelect={(e) => e.preventDefault()}
              title="End turn sets every idle survivor who can rest to rest, without asking."
            >
              <span
                aria-hidden
                // Its own colour: the highlighted row turns its text dark, which vanished on the dark box.
                className="flex h-4 w-4 items-center justify-center rounded border border-line bg-panel text-accent"
              >
                <DropdownMenu.ItemIndicator>✓</DropdownMenu.ItemIndicator>
              </span>
              Auto-Rest
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.Separator className="my-1 h-px bg-line" />
            <DropdownMenu.Item
              className={ITEM}
              aria-label={`Seed ${seed}: click to copy`}
              // Stay open, so the player sees it was copied.
              onSelect={(e) => {
                e.preventDefault();
                void copy();
              }}
            >
              <span className="block text-xs text-muted">
                Seed · {copied ? 'Copied!' : 'click to copy'}
              </span>
              <code className="font-mono" data-testid="seed">
                {seed}
              </code>
            </DropdownMenu.Item>
            <DropdownMenu.Item
              className={ITEM}
              onSelect={exportReport}
              title="Saves a file with your seed, the event log and the full game state, so your run can be reviewed."
            >
              Export logs
            </DropdownMenu.Item>
            <DropdownMenu.Item className={ITEM} onSelect={() => setChangelogOpen(true)}>
              What's new
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-line" />
            <DropdownMenu.Label className="px-2 py-1 text-xs text-faint" data-testid="version">
              ZSS v{APP_VERSION}
            </DropdownMenu.Label>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <NewGameDialog key={dialogKey} open={newGameOpen} onOpenChange={setNewGameOpen} />
      <ChangelogDialog open={changelogOpen} onOpenChange={setChangelogOpen} />
    </>
  );
}
