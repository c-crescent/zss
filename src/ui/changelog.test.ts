import pkg from '../../package.json';
import { boldParts, CHANGELOG, parseChangelog } from './changelog';

describe('changelog', () => {
  it('reads versions, headings, wrapped list items and paragraphs, skipping comments', () => {
    const text = [
      '# Title',
      '<!-- for developers -->',
      '## 1.0.0',
      'Intro line one',
      'and two.',
      '',
      '### New',
      '- **Thing.** First',
      '  wrapped.',
      '- Second',
    ].join('\n');
    expect(parseChangelog(text)).toEqual([
      {
        title: '1.0.0',
        blocks: [
          { kind: 'paragraph', text: 'Intro line one and two.' },
          { kind: 'heading', text: 'New' },
          { kind: 'list', items: ['**Thing.** First wrapped.', 'Second'] },
        ],
      },
    ]);
  });

  it('splits bold text', () => {
    expect(boldParts('a **b** c')).toEqual([
      { text: 'a ', bold: false },
      { text: 'b', bold: true },
      { text: ' c', bold: false },
    ]);
  });

  it('has an entry for the current version', () => {
    expect(CHANGELOG.some((v) => v.title.startsWith(`${pkg.version} `))).toBe(true);
  });

  it('hides Unreleased only while it has nothing in it', () => {
    const unreleased = CHANGELOG.find((v) => v.title === 'Unreleased');
    if (unreleased) {
      expect(
        unreleased.blocks.every((b) => b.kind === 'paragraph' && b.text === 'Nothing yet.'),
      ).toBe(false);
    }
  });
});
