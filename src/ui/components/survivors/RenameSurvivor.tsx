import { useState, type FormEvent } from 'react';
import { HUMAN_RULES } from '@/content';
import { canRenameHuman, fullName, type Human } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { PencilIcon } from '../base/PencilIcon';

interface RenameSurvivorProps {
  human: Human;
  /** Whether the name form is open (the visible name is hidden meanwhile). */
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/**
 * Beside a survivor's name in the survivor panel: a pencil button that swaps
 * the name for a small form. The name is free text, not "first last".
 */
export function RenameSurvivor({ human, editing, onEditingChange }: RenameSurvivorProps) {
  const game = useGameStore((s) => s.game);
  const renameHuman = useGameStore((s) => s.renameHuman);
  const over = useGameOver();
  const [draft, setDraft] = useState(fullName(human));

  if (!editing) {
    return (
      <button
        type="button"
        disabled={over}
        aria-label={`Rename ${fullName(human)}`}
        title="Rename survivor"
        onClick={() => {
          setDraft(fullName(human));
          onEditingChange(true);
        }}
        className="rounded p-1 text-muted hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
      >
        <PencilIcon />
      </button>
    );
  }

  const reason = canRenameHuman(game, human.id, draft);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (renameHuman(human.id, draft) === null) onEditingChange(false);
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Rename survivor"
      className="flex flex-wrap items-center gap-2"
    >
      <input
        type="text"
        aria-label="Survivor name"
        value={draft}
        maxLength={HUMAN_RULES.maxNameLength}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        className="w-56 rounded border border-line bg-raised px-2 py-0.5 text-base text-ink"
      />
      <span className="text-xs text-muted tabular-nums" data-testid="survivor-name-count">
        {draft.length}/{HUMAN_RULES.maxNameLength}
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
