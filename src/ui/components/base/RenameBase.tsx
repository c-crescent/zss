import { useState, type FormEvent } from 'react';
import { BASE_RULES } from '@/content';
import { canRenameBase } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';

interface RenameBaseProps {
  /** Whether the name form is open (the other buttons step aside meanwhile). */
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/**
 * Rename, along the bottom of the base's sheet: the button gives way to a
 * small form, with a character count and the reason a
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
        className="btn-quiet btn btn-line max-sm:btn-icon short:btn-icon"
      >
        <Icon name="pen" />
        <span className="max-sm:sr-only short:sr-only">Rename</span>
      </button>
    );
  }

  const reason = canRenameBase(game, draft);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (renameBase(draft) === null) onEditingChange(false);
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Rename base"
      className="flex flex-1 flex-wrap items-center justify-end gap-2"
    >
      <input
        type="text"
        aria-label="Base name"
        value={draft}
        maxLength={BASE_RULES.maxNameLength}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        className="field w-64 max-w-full"
      />
      <span className="text-xs text-muted tabular-nums" data-testid="base-name-count">
        {draft.length}/{BASE_RULES.maxNameLength}
      </span>
      <button type="submit" disabled={reason !== null} className="btn">
        Save
      </button>
      <button type="button" onClick={() => onEditingChange(false)} className="btn btn-line">
        Cancel
      </button>
      {reason && (
        <p role="alert" className="w-full text-sm text-danger">
          {reason}
        </p>
      )}
    </form>
  );
}
