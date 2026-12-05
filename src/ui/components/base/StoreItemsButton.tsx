import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { ITEM_CATEGORY_IDS } from '@/content';
import { canStoreAll, carriedAtBase, gameOverBlock, type StoreFilter } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { CATEGORY_PLURAL } from '../../labels';
import { Tip } from '../Tip';

const FILTERS: { id: StoreFilter; label: string }[] = [
  { id: 'all', label: 'Everything' },
  ...ITEM_CATEGORY_IDS.map((id) => ({ id, label: CATEGORY_PLURAL[id] })),
];

/**
 * In the base panel: every survivor at the base puts what they carry into
 * storage, either everything or one category (materials, weapons, food,
 * medicine…). Each choice shows how many items it would move, and is greyed
 * out, with the reason, when it can't. The menu stays open after a choice so
 * several can be made in a row (it closes itself once there is nothing left).
 */
export function StoreItemsButton() {
  const game = useGameStore((s) => s.game);
  const [open, setOpen] = useState(false);
  const storeAllItems = useGameStore((s) => s.storeAllItems);
  // The button itself is off only when the run is over or there is nothing at all to store
  // (a full storage still leaves some choices that might fit, so it stays on).
  const idle =
    gameOverBlock(game) ?? (carriedAtBase(game, 'all') === 0 ? canStoreAll(game, 'all') : null);

  return (
    <DropdownMenu.Root open={open && idle === null} onOpenChange={setOpen}>
      <Tip
        content={
          idle ?? 'Every survivor at the base moves what they carry into storage: choose what.'
        }
      >
        {/* Wrapper keeps the tooltip working while the button is disabled. */}
        <span tabIndex={idle ? 0 : -1} className="inline-flex">
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              disabled={idle !== null}
              className="rounded border border-accent px-2 py-0.5 text-xs text-accent normal-case hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
            >
              Store items…
            </button>
          </DropdownMenu.Trigger>
        </span>
      </Tip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={4}
          align="end"
          className="z-50 min-w-52 rounded border border-line bg-raised p-1 text-sm normal-case shadow-lg shadow-scrim/40"
        >
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted">
            Put into storage
          </DropdownMenu.Label>
          {FILTERS.map(({ id, label }) => {
            const blocked = canStoreAll(game, id);
            return (
              <DropdownMenu.Item
                key={id}
                disabled={blocked !== null}
                title={blocked ?? undefined}
                onSelect={(e) => {
                  // Stay open so several categories can be stored in a row.
                  e.preventDefault();
                  storeAllItems(id);
                }}
                className="flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-1 outline-none data-disabled:cursor-not-allowed data-disabled:text-faint data-highlighted:bg-accent data-highlighted:text-accent-ink data-disabled:data-highlighted:bg-transparent data-disabled:data-highlighted:text-faint"
              >
                <span className={id === 'all' ? 'font-medium' : undefined}>{label}</span>
                <span className="tabular-nums opacity-70">{carriedAtBase(game, id)}</span>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
