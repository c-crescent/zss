import { ATTRIBUTES } from './attributes';
import { SKILLS } from './skills';
import { TRAIT_IDS, TRAIT_MODS, TRAIT_RULES, TRAITS, traitDef } from './traits';

describe('trait content', () => {
  it('has a pool of about 90 traits with unique names', () => {
    expect(TRAIT_IDS.length).toBe(89);
    expect(new Set(TRAIT_IDS.map((id) => TRAITS[id].name)).size).toBe(TRAIT_IDS.length);
  });

  it('has enough of each kind for the boon-and-flaw guarantee', () => {
    const count = (k: string) => TRAIT_IDS.filter((id) => TRAITS[id].kind === k).length;
    expect(count('boon') + count('mixed')).toBeGreaterThan(20);
    expect(count('flaw') + count('mixed')).toBeGreaterThan(20);
    expect(count('boon')).toBeGreaterThan(0);
    expect(count('flaw')).toBeGreaterThan(0);
  });

  it('gives every trait a description and some effect, using only real ids', () => {
    for (const id of TRAIT_IDS) {
      const t = traitDef(id);
      expect(t.description.length).toBeGreaterThan(5);
      const effects = [t.attributes, t.skills, t.mods].filter(
        (e) => e && Object.keys(e).length > 0,
      );
      expect(effects.length, id).toBeGreaterThan(0);
      for (const a of Object.keys(t.attributes ?? {}))
        expect(a in ATTRIBUTES, `${id} ${a}`).toBe(true);
      for (const s of Object.keys(t.skills ?? {})) expect(s in SKILLS, `${id} ${s}`).toBe(true);
      for (const m of Object.keys(t.mods ?? {}))
        expect(TRAIT_MODS as readonly string[], `${id} ${m}`).toContain(m);
    }
  });

  it('makes every exclusion real, mutual and never with itself', () => {
    for (const id of TRAIT_IDS) {
      for (const other of traitDef(id).excludes ?? []) {
        expect(other, `${id} excludes ${other}`).not.toBe(id);
        expect(other in TRAITS, `${id} excludes ${other}`).toBe(true);
        expect(
          traitDef(other as keyof typeof TRAITS).excludes ?? [],
          `${other} back to ${id}`,
        ).toContain(id);
      }
    }
  });

  it('uses every modifier it declares', () => {
    const used = new Set(TRAIT_IDS.flatMap((id) => Object.keys(traitDef(id).mods ?? {})));
    for (const m of TRAIT_MODS) expect(used.has(m), m).toBe(true);
  });

  it('has positive rarity weights and two traits per survivor', () => {
    expect(TRAIT_RULES.perSurvivor).toBe(2);
    for (const w of Object.values(TRAIT_RULES.rarityWeights)) expect(w).toBeGreaterThan(0);
  });
});
