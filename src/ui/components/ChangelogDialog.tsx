import { boldParts, CHANGELOG, type ChangelogBlock } from '../changelog';
import { APP_VERSION } from '../version';
import { AskDialog } from './AskDialog';

function Text({ text }: { text: string }) {
  return (
    <>
      {boldParts(text).map((p, i) =>
        p.bold ? (
          <strong key={i} className="font-extrabold">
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
    return <h4 className="mt-3 text-base">{block.text}</h4>;
  }
  if (block.kind === 'paragraph') {
    return (
      <p className="mt-1 text-base font-medium">
        <Text text={block.text} />
      </p>
    );
  }
  return (
    <ul className="mt-1 list-disc space-y-1.5 pl-5 text-base font-medium marker:text-faint">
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
    <AskDialog
      open={open}
      onOpenChange={onOpenChange}
      title="What's new"
      closeButton
      actions={<p className="mr-auto text-xs text-muted">You're on v{APP_VERSION}</p>}
    >
      {CHANGELOG.map((version) => (
        <section key={version.title} aria-label={version.title} className="mt-6 first:mt-0">
          <h3 className="sticky -top-4 z-5 -mx-4 bg-surface px-4 pt-2 pb-1.5 text-xl text-warn">
            {version.title}
          </h3>
          {version.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </section>
      ))}
    </AskDialog>
  );
}
