import changelogText from '../../CHANGELOG.md?raw';

/**
 * The changelog (CHANGELOG.md at the repo root), read at build time and split
 * into versions for the What's new dialog. It understands only what the file
 * uses: "## " version headings, "### " section headings, "- " list items
 * (wrapped lines join the item above), plain paragraphs, and **bold**.
 * HTML comments (notes for developers) and the "# " title are skipped.
 */

export type ChangelogBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] };

export interface ChangelogVersion {
  title: string;
  blocks: ChangelogBlock[];
}

export function parseChangelog(text: string): ChangelogVersion[] {
  const versions: ChangelogVersion[] = [];
  const lines = text.replace(/<!--[\s\S]*?-->/g, '').split('\n');
  let current: ChangelogVersion | null = null;
  let last: ChangelogBlock | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('## ')) {
      current = { title: line.slice(3).trim(), blocks: [] };
      versions.push(current);
      last = null;
    } else if (!current || line.startsWith('# ')) {
      continue;
    } else if (line === '') {
      last = null;
    } else if (line.startsWith('### ')) {
      current.blocks.push({ kind: 'heading', text: line.slice(4).trim() });
      last = null;
    } else if (line.startsWith('- ')) {
      if (last?.kind !== 'list') {
        last = { kind: 'list', items: [] };
        current.blocks.push(last);
      }
      last.items.push(line.slice(2).trim());
    } else if (last?.kind === 'list') {
      const i = last.items.length - 1;
      last.items[i] = `${last.items[i] ?? ''} ${line}`;
    } else if (last?.kind === 'paragraph') {
      last.text = `${last.text} ${line}`;
    } else {
      last = { kind: 'paragraph', text: line };
      current.blocks.push(last);
    }
  }
  return versions;
}

/** Splits "a **b** c" into plain and bold parts. */
export function boldParts(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter((p) => p !== '')
    .map((p) =>
      p.startsWith('**') && p.endsWith('**')
        ? { text: p.slice(2, -2), bold: true }
        : { text: p, bold: false },
    );
}

/** The game's changelog, newest first, without an empty "Unreleased" section. */
export const CHANGELOG: ChangelogVersion[] = parseChangelog(changelogText).filter(
  (v) =>
    !(
      v.title === 'Unreleased' &&
      v.blocks.every((b) => b.kind === 'paragraph' && b.text === 'Nothing yet.')
    ),
);
