import type { AttributeId } from './attributes';

/**
 * HUMAN SKILLS
 *
 * Learned abilities. A skill's value is its linked attribute plus the ranks
 * trained in it, from 1 to 20 (limits in HUMAN_RULES, rules.ts). Survivors
 * gain skill points by levelling up and spend them on ranks.
 *
 * Design rule: every attribute has 5 skills, except Luck, which has none.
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
  resistance: {
    name: 'Resistance',
    attribute: 'strength',
    description: 'Physical toughness against trauma.',
  },
  meleeWeapons: {
    name: 'Melee Weapons',
    attribute: 'strength',
    description: 'Bats, axes, pipes and blades.',
  },
  endurance: {
    name: 'Endurance',
    attribute: 'strength',
    description: 'Keeping going through long, hard work, marches and fights.',
  },
  carry: {
    name: 'Carry',
    attribute: 'strength',
    description: 'Hauling heavy loads. Raises how much weight you can carry (encumbrance).',
  },

  // ── Speed ────────────────────────────────────────────────
  reflexes: {
    name: 'Reflexes',
    attribute: 'speed',
    description: 'Reacting in an instant when something lunges out of the dark.',
  },
  awareness: {
    name: 'Awareness',
    attribute: 'speed',
    description: 'Noticing threats and movement around you before it is too late.',
  },
  climb: {
    name: 'Climb',
    attribute: 'speed',
    description: 'Scaling fences, walls and rooftops.',
  },
  dodge: {
    name: 'Dodge',
    attribute: 'speed',
    description: 'Getting out of the way of grasping hands and teeth.',
  },
  swim: {
    name: 'Swim',
    attribute: 'speed',
    description: 'Crossing rivers and flooded streets.',
  },

  // ── Intelligence ─────────────────────────────────────────
  electronics: {
    name: 'Electronics',
    attribute: 'intelligence',
    description: 'Wiring, radios, generators and alarms.',
  },
  humanBiology: {
    name: 'Human Biology',
    attribute: 'intelligence',
    description: 'How the body works, and how the infection changes it.',
  },
  engineering: {
    name: 'Engineering',
    attribute: 'intelligence',
    description: 'Building, repairing and fortifying structures and machines.',
  },
  medicine: {
    name: 'Medicine',
    attribute: 'intelligence',
    description: 'Treating wounds, infections and illness.',
  },
  nature: {
    name: 'Nature',
    attribute: 'intelligence',
    description: 'Foraging, farming, tracking and living off the land.',
  },

  // ── Perception ───────────────────────────────────────────
  driving: {
    name: 'Driving',
    attribute: 'perception',
    description: 'Handling cars, vans and motorbikes, often badly maintained ones.',
  },
  rangedWeapons: {
    name: 'Ranged Weapons',
    attribute: 'perception',
    description: 'Bows, crossbows and thrown weapons.',
  },
  lockpicking: {
    name: 'Lockpicking',
    attribute: 'perception',
    description: 'Opening locked doors, cabinets and cars without making noise.',
  },
  stealth: {
    name: 'Stealth',
    attribute: 'perception',
    description: 'Moving unseen and unheard.',
  },
  firearms: {
    name: 'Firearms',
    attribute: 'perception',
    description: 'Aiming and handling guns.',
  },

  // ── Mental ───────────────────────────────────────────────
  fortitude: {
    name: 'Fortitude',
    attribute: 'mental',
    description: 'Mental toughness against stress.',
  },
  charm: {
    name: 'Charm',
    attribute: 'mental',
    description: 'Winning people over and keeping them friendly.',
  },
  barter: {
    name: 'Barter',
    attribute: 'mental',
    description: 'Getting a good deal when trading with other survivors.',
  },
  intimidate: {
    name: 'Intimidate',
    attribute: 'mental',
    description: 'Getting your way through threats and presence.',
  },
  psychology: {
    name: 'Psychology',
    attribute: 'mental',
    description: 'Understanding people: reading intentions and helping others cope.',
  },

  // ── Luck ─────────────────────────────────────────────────
  // No skills: Luck works on its own.
} as const satisfies Record<string, SkillDef>;

export type SkillId = keyof typeof SKILLS;

export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
