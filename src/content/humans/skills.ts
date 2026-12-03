import type { AttributeId } from './attributes';

/**
 * HUMAN SKILLS
 *
 * Learned abilities. A skill's value is its linked attribute plus the
 * points trained in it (up to 80), at most 100 (limits in HUMAN_RULES, rules.ts). Points
 * start at 0 (plus a few starting boosts); survivors gain more by levelling
 * up.
 *
 * Design rule: every attribute has 3 skills, except Luck, which has none.
 * (content test: humans.test.ts checks this.)
 *
 * To add a skill: add an entry below, under its attribute. TypeScript checks
 * that `attribute` is a real attribute id. The key (e.g. `meleeWeapons`) is the
 * id used in code and saves; `name` and `description` are shown to the player.
 */

export interface SkillDef {
  name: string;
  /** The attribute this skill draws on. */
  attribute: AttributeId;
  description: string;
}

export const SKILLS = {
  // ── Strength ─────────────────────────────────────────────
  unarmed: {
    name: 'Unarmed',
    attribute: 'strength',
    description: 'Fighting with fists, feet and whatever is to hand.',
  },
  meleeWeapons: {
    name: 'Melee Weapons',
    attribute: 'strength',
    description: 'Bats, axes, pipes and blades.',
  },
  endurance: {
    name: 'Endurance',
    attribute: 'strength',
    description:
      'Keeping going through long, hard work, marches and fights, and toughness against trauma.',
  },

  // ── Speed ────────────────────────────────────────────────
  reflexes: {
    name: 'Reflexes',
    attribute: 'speed',
    description: 'Reacting in an instant: getting out of the way of grasping hands and teeth.',
  },
  awareness: {
    name: 'Awareness',
    attribute: 'speed',
    description: 'Noticing threats and movement around you before it is too late.',
  },
  athletics: {
    name: 'Athletics',
    attribute: 'speed',
    description: 'Climbing fences and rooftops, and swimming rivers and flooded streets.',
  },

  // ── Intelligence ─────────────────────────────────────────
  cooking: {
    name: 'Cooking',
    attribute: 'intelligence',
    description: 'Turning scavenged ingredients into proper meals in the base kitchen.',
  },
  engineering: {
    name: 'Engineering',
    attribute: 'intelligence',
    description: 'Building, repairing and fortifying structures and machines.',
  },
  medicine: {
    name: 'Medicine',
    attribute: 'intelligence',
    description:
      'Treating wounds, infections and illness. Each point heals 1 more health whenever this survivor uses medicine.',
  },

  // ── Perception ───────────────────────────────────────────
  rangedWeapons: {
    name: 'Ranged Weapons',
    attribute: 'perception',
    description: 'Bows, crossbows and thrown weapons.',
  },
  stealth: {
    name: 'Stealth',
    attribute: 'perception',
    description: 'Moving unseen and unheard, and getting through locked doors quietly.',
  },
  firearms: {
    name: 'Firearms',
    attribute: 'perception',
    description: 'Aiming and handling guns.',
  },

  // ── Mental ───────────────────────────────────────────────
  charm: {
    name: 'Charm',
    attribute: 'mental',
    description:
      'Winning people over and keeping them friendly. Persuades survivors you meet. Every 20 points adds 1 to how fast this survivor warms to others each turn, and how fast others warm to them.',
  },
  barter: {
    name: 'Barter',
    attribute: 'mental',
    description:
      'Getting a good deal when trading. The best barterer at the base takes 0.5% a point off a caravan’s asking price, and every 20 points (up to 3) brings one rare item when a caravan arrives: a good weapon, and from 40 points a Serum.',
  },
  intimidate: {
    name: 'Intimidate',
    attribute: 'mental',
    description:
      'Getting your way through threats and presence. Cows survivors you meet. At the base, the best Intimidate spares the others the stress of low needs: 1% a point, at most 40%. The price: every 10 points takes 1 off how fast others warm to this survivor each turn.',
  },

  // ── Luck ─────────────────────────────────────────────────
  // No skills: Luck works on its own.
} as const satisfies Record<string, SkillDef>;

export type SkillId = keyof typeof SKILLS;

export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
