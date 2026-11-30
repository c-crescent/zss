import { useState, type FormEvent } from 'react';
import { BASE_RULES } from '@/content';
import { canRenameBase } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { PencilIcon } from './PencilIcon';

interface RenameBaseProps {
  /** Whether the name form is open (the visible name is hidden meanwhile). */
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/**
 * Beside the base's name (Base card and base panel): a pencil button that
 * swaps the name for a small form, with a character count and the reason a
 * name is refused.
 */
export function RenameBase({ editing, onEditingChange }: RenameBaseProps) {
  const game = useGameStore((s) => s.game);
  const renameBase = useGameStore((s) => s.renameBase);
  const over = useGameOver();
  const [draft, setDraft] = useState(game.base.name);

  if (!editing) {
    return (
      <button
        type="button"
        disabled={over}
        aria-label="Rename base"
        title="Rename base"
        onClick={() => {
          setDraft(game.base.name);
          onEditingChange(true);
        }}
        className="rounded p-1 text-muted hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
      >
        <PencilIcon />
      </button>
    );
  }

  const reason = canRenameBase(game, draft);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (renameBase(draft) === null) onEditingChange(false);
  };

  return (
    <form onSubmit={submit} aria-label="Rename base" className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        aria-label="Base name"
        value={draft}
        maxLength={BASE_RULES.maxNameLength}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        className="w-64 rounded border border-line bg-raised px-2 py-0.5 text-base text-ink"
      />
      <span className="text-xs text-muted tabular-nums" data-testid="base-name-count">
        {draft.length}/{BASE_RULES.maxNameLength}
      </span>
      <button
        type="submit"
        disabled={reason !== null}
        className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => onEditingChange(false)}
        className="rounded px-2 py-0.5 text-xs text-muted hover:text-ink"
      >
        Cancel
      </button>
      {reason && (
        <p role="alert" className="w-full text-xs text-danger">
          {reason}
        </p>
      )}
    </form>
  );
}
