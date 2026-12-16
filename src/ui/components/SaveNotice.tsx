import { readUnreadableSave, useGameStore } from '@/store/gameStore';

/**
 * Shown when the autosave couldn't be read on load. Says what happened (a
 * backup was loaded, or a fresh game started) and offers the unreadable save
 * as a file, so a run is never lost without the player knowing.
 */
export function SaveNotice() {
  const notice = useGameStore((s) => s.saveNotice);
  const dismiss = useGameStore((s) => s.dismissSaveNotice);
  if (!notice) return null;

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
      className="mx-3 mt-1 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-3 border-warn bg-panel px-4 py-2.5 text-sm"
    >
      <p className="min-w-0 flex-1">
        {notice === 'backup'
          ? 'Your last save could not be read, so an earlier backup was loaded. Some recent progress may be missing.'
          : 'Your last save could not be read (it may be from an older version), so a new game was started.'}{' '}
        The unreadable save has been kept.
      </p>
      <button type="button" onClick={() => void download()} className="btn btn-sm">
        Download it
      </button>
      <button type="button" onClick={dismiss} className="btn btn-sm btn-line">
        Dismiss
      </button>
    </div>
  );
}
