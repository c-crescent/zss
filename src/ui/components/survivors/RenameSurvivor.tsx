import { useState, type FormEvent } from 'react';
import { HUMAN_RULES } from '@/content';
import { canRenameHuman, fullName, type Human } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';

interface RenameSurvivorProps {
  human: Human;
  /** Whether the name form is open (the other buttons step aside meanwhile). */
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/**
 * Rename, along the bottom of a survivor's sheet: the button gives way to a
 * small form. The name is free text, not "first last".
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
        className="btn-quiet btn btn-line max-sm:btn-icon"
      >
        <Icon name="pen" />
        <span className="max-sm:sr-only">Rename</span>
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
      className="flex flex-1 flex-wrap items-center justify-end gap-2"
    >
      <input
        type="text"
        aria-label="Survivor name"
        value={draft}
        maxLength={HUMAN_RULES.maxNameLength}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        className="field w-56 max-w-full"
      />
      <span className="text-xs text-muted tabular-nums" data-testid="survivor-name-count">
        {draft.length}/{HUMAN_RULES.maxNameLength}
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
