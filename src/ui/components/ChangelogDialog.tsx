import * as Dialog from '@radix-ui/react-dialog';
import { boldParts, CHANGELOG, type ChangelogBlock } from '../changelog';
import { APP_VERSION } from '../version';

function Text({ text }: { text: string }) {
  return (
    <>
      {boldParts(text).map((p, i) =>
        p.bold ? (
          <strong key={i} className="font-semibold text-ink">
            {p.text}
          </strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

function Block({ block }: { block: ChangelogBlock }) {
  if (block.kind === 'heading') {
    return <h4 className="mt-3 text-xs tracking-wide text-muted uppercase">{block.text}</h4>;
  }
  if (block.kind === 'paragraph') {
    return (
      <p className="mt-1 text-sm text-muted">
        <Text text={block.text} />
      </p>
    );
  }
  return (
    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
      {block.items.map((item, i) => (
        <li key={i}>
          <Text text={item} />
        </li>
      ))}
    </ul>
  );
}

/** What's new: the changelog, newest version first. Opened from the game menu. */
export function ChangelogDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
        <Dialog.Content className="fixed inset-2 z-50 m-auto flex h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-lg flex-col rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold">What's new</Dialog.Title>
            <span className="text-xs text-faint">You're on v{APP_VERSION}</span>
          </div>
          <Dialog.Description className="sr-only">
            Changes in each version of the game, newest first.
          </Dialog.Description>
          <div data-scroll className="mt-2 overflow-y-auto pr-1">
            {CHANGELOG.map((version) => (
              <section key={version.title} aria-label={version.title} className="mt-3 first:mt-0">
                <h3 className="font-semibold text-accent">{version.title}</h3>
                {version.blocks.map((block, i) => (
                  <Block key={i} block={block} />
                ))}
              </section>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Dialog.Close asChild>
              <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                Close
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
