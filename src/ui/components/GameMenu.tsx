import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { runReportFileName, runReportJson } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../art/Icon';
import { APP_VERSION } from '../version';
import { ChangelogDialog } from './ChangelogDialog';
import { NewGameDialog } from './NewGameDialog';
import { StoryReader } from './StoryReader';
import { ButtonTip } from './ButtonTip';

/**
 * The menu in the header: New game, the Auto-Rest setting, and
 * below it the run's seed (click to copy it for sharing), Story (read what has been told again), Export logs
 * (downloads a report of the run), What's new (the changelog), and the game's version at the bottom.
 */
export function GameMenu() {
  const seed = useGameStore((s) => s.game.seed);
  const autoRest = useGameStore((s) => s.autoRest);
  const setAutoRest = useGameStore((s) => s.setAutoRest);
  const [copied, setCopied] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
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
            className="grid h-11 w-9 shrink-0 place-items-center text-ink hover:text-warn sm:w-11"
          >
            <Icon name="menu" className="h-7 w-7" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            sideOffset={6}
            align="end"
            collisionPadding={8}
            className="menu max-h-(--radix-dropdown-menu-content-available-height) min-w-64"
          >
            <DropdownMenu.Item
              className="menu-item"
              onSelect={() => {
                setDialogKey((k) => k + 1);
                setNewGameOpen(true);
              }}
            >
              New game…
            </DropdownMenu.Item>
            <ButtonTip
              content="End turn sets every idle survivor who can rest to rest, without asking."
              disabled={false}
              className="block border-t border-hair"
            >
              <DropdownMenu.CheckboxItem
                className="menu-item"
                checked={autoRest}
                onCheckedChange={setAutoRest}
                // Stay open, so the player sees the box tick.
                onSelect={(e) => e.preventDefault()}
              >
                <span
                  aria-hidden
                  className="flex h-5 w-5 items-center justify-center border-2 border-current text-base leading-none"
                >
                  <DropdownMenu.ItemIndicator>✓</DropdownMenu.ItemIndicator>
                </span>
                Auto-Rest
              </DropdownMenu.CheckboxItem>
            </ButtonTip>
            <DropdownMenu.Separator className="h-0.75 bg-accent" />
            <DropdownMenu.Item
              className="menu-item"
              aria-label={`Seed ${seed}: click to copy`}
              // Stay open, so the player sees it was copied.
              onSelect={(e) => {
                e.preventDefault();
                void copy();
              }}
            >
              <span>
                <span className="block text-xs opacity-80">
                  Seed · {copied ? 'Copied!' : 'click to copy'}
                </span>
                <code className="font-sans font-extrabold" data-testid="seed">
                  {seed}
                </code>
              </span>
            </DropdownMenu.Item>
            <DropdownMenu.Item
              className="menu-item border-t border-hair"
              onSelect={() => setStoryOpen(true)}
            >
              Story
            </DropdownMenu.Item>
            <ButtonTip
              content="Saves a file with your seed, the event log and the full game state, so your run can be reviewed."
              disabled={false}
              className="block border-t border-hair"
            >
              <DropdownMenu.Item className="menu-item" onSelect={exportReport}>
                Export logs
              </DropdownMenu.Item>
            </ButtonTip>
            <DropdownMenu.Item className="menu-item" onSelect={() => setChangelogOpen(true)}>
              What's new
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="h-0.75 bg-accent" />
            <DropdownMenu.Label className="px-3 py-2 text-xs text-muted" data-testid="version">
              ZSS v{APP_VERSION}
            </DropdownMenu.Label>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <NewGameDialog key={dialogKey} open={newGameOpen} onOpenChange={setNewGameOpen} />
      {storyOpen && <StoryReader onClose={() => setStoryOpen(false)} />}
      <ChangelogDialog open={changelogOpen} onOpenChange={setChangelogOpen} />
    </>
  );
}
