import { readUnreadableSave, useGameStore, type LoadNotice } from '@/store/gameStore';

/**
 * Shown after loading the autosave when there is something to tell: the run
 * was carried over from an older version (docs/save-migrations.md), or the
 * save couldn't be read and a backup or a fresh game was loaded instead. A
 * save that couldn't be read is offered as a file, so a run is never lost
 * without the player knowing.
 */

/** Each notice's text; `kept`: a save was kept aside (readUnreadableSave), so it is offered for download. */
const MESSAGES: Record<LoadNotice, { text: string; kept: boolean; border: string }> = {
  upgraded: {
    text: 'Your run was carried over from an older version of the game. New runs may start a little differently.',
    kept: false,
    border: 'border-accent',
  },
  backup: {
    text: 'Your last save could not be read, so an earlier backup was loaded. Some recent progress may be missing. The unreadable save has been kept.',
    kept: true,
    border: 'border-warn',
  },
  tooOld: {
    text: 'Your last save is from a version too old to carry over, so a new game was started. The old save has been kept.',
    kept: true,
    border: 'border-warn',
  },
  unreadable: {
    text: 'Your last save could not be read, so a new game was started. The unreadable save has been kept.',
    kept: true,
    border: 'border-warn',
  },
};
export function SaveNotice() {
  const notice = useGameStore((s) => s.saveNotice);
  const dismiss = useGameStore((s) => s.dismissSaveNotice);
  if (!notice) return null;
  const { text, kept, border } = MESSAGES[notice];

  const download = async () => {
    const kept = await readUnreadableSave();
    if (!kept) return;
    const url = URL.createObjectURL(new Blob([kept.data], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `zss-unreadable-save-${new Date(kept.savedAt).toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="alert"
      className={`flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-panel px-4 py-3 text-sm ${border}`}
    >
      <p className="min-w-0 flex-1">{text}</p>
      {kept && (
        <button
          type="button"
          onClick={() => void download()}
          className="rounded border border-accent px-2 py-1 text-accent hover:bg-accent/15"
        >
          Download it
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        className="rounded px-2 py-1 text-muted hover:text-ink"
      >
        Dismiss
      </button>
    </div>
  );
}
