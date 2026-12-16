import { TRAIT_IDS, traitDef } from '@/content';
import { traitEffects } from './traitText';

describe('traitEffects', () => {
  it('gives a line with a number for everything a trait changes', () => {
    for (const id of TRAIT_IDS) {
      const { attributes, skills, mods } = traitDef(id);
      const changes = [attributes, skills, mods].flatMap((part) => Object.keys(part ?? {}));
      const lines = traitEffects(id);
      expect(lines, id).toHaveLength(changes.length);
      expect(lines.length, id).toBeGreaterThan(0);
      for (const line of lines) expect(line, id).toMatch(/\d/);
    }
  });

  it('words attributes, skills, flat numbers and percentages', () => {
    expect(traitEffects('athletic')).toEqual(['+2 starting Speed', '+5 maximum stamina']);
    expect(traitEffects('gearhead')).toEqual(['+10 Engineering', '−5 Charm']);
    expect(traitEffects('strongImmune')).toEqual([
      '+25% time before an infection turns them',
      '−5 points on the chance of a bite',
    ]);
  });

  it('gives turns as time', () => {
    expect(traitEffects('goodResponder')).toEqual(['+1 day held back by Antibiotics']);
    expect(traitEffects('quickHands')).toEqual(['−6 hours to build, upgrade, demolish or craft']);
  });

  it('takes what a trait spares them from the rules', () => {
    expect(traitEffects('insomniac')).toContain('Spared the −10% fight score in the dark');
  });
});
