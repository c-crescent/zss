import { GUIDE } from './guide';

describe('the guide', () => {
  it('starts with the base and survivors, then what to do', () => {
    expect(GUIDE.slice(0, 3).map((p) => p.id)).toEqual(['base', 'survivors', 'todo']);
  });

  it('has no empty section, and no two with the same title in a part', () => {
    for (const part of GUIDE) {
      const titles = part.sections.map((s) => s.title);
      expect(new Set(titles).size).toBe(titles.length);
      for (const s of part.sections) {
        const lines = (s.points?.length ?? 0) + (s.steps?.length ?? 0);
        expect(lines > 0 || s.catalogue !== undefined, `${part.label}: ${s.title}`).toBe(true);
      }
    }
  });

  it('fills in every number and closes every bold word', () => {
    const lines = GUIDE.flatMap((p) => p.sections).flatMap((s) => [
      ...(s.points ?? []),
      ...(s.steps ?? []),
    ]);
    for (const line of lines) {
      expect(line).not.toMatch(/undefined|NaN|\[object/);
      expect(line.split('**').length % 2, line).toBe(1);
    }
  });
});
