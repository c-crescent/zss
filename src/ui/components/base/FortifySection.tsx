import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { BASE_RULES } from '@/content';
import { canFortify, fullName, humansAtBase } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { SurvivorName } from '../survivors/SurvivorName';

/**
 * In the base panel: who's fortifying the base (each adds
 * BASE_RULES.fortifyPerTurn a turn while at home), with + to assign more
 * and × to take someone off.
 */
export function FortifySection() {
  const game = useGameStore((s) => s.game);
  const setFortifying = useGameStore((s) => s.setFortifying);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const fortifiers = game.base.fortifierIds
    .map((id) => game.humans.find((h) => h.id === id))
    .filter((h) => h !== undefined);
  const candidates = humansAtBase(game).filter((h) => canFortify(game, h.id) === null);

  return (
    <section aria-label="Fortifying">
      <h4 className="mb-1 flex justify-between text-xs tracking-wide text-muted uppercase">
        Fortifying
        <span className="normal-case">+{BASE_RULES.fortifyPerTurn} a turn each</span>
      </h4>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {fortifiers.length === 0 && <span className="text-faint">Nobody.</span>}
        {fortifiers.map((h) => (
          <span
            key={h.id}
            className="flex items-center gap-1 rounded-full bg-accent/20 py-0.5 pr-1 pl-2 text-ink"
          >
            <SurvivorName human={h} />
            <button
              type="button"
              disabled={over}
              onClick={() => setFortifying(h.id, false)}
              aria-label={`Stop ${fullName(h)} fortifying`}
              className="rounded-full px-1 text-muted hover:text-danger disabled:cursor-not-allowed"
            >
              ×
            </button>
          </span>
        ))}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              disabled={over || candidates.length === 0}
              aria-label="Assign a survivor to fortify"
              title={candidates.length === 0 ? 'Nobody at the base is free to fortify.' : undefined}
              className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-accent leading-none text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
            >
              +
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              sideOffset={4}
              align="start"
              className="z-50 min-w-44 rounded border border-line bg-raised p-1 text-sm shadow-lg shadow-scrim/40"
            >
              {candidates.map((h) => (
                <DropdownMenu.Item
                  key={h.id}
                  onSelect={() => setError(setFortifying(h.id, true))}
                  className="cursor-pointer rounded px-2 py-1 outline-none data-highlighted:bg-accent data-highlighted:text-accent-ink"
                >
                  <SurvivorName human={h} />
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
