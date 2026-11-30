/**
 * HUMAN ATTRIBUTES
 *
 * A survivor's innate qualities, from 1 (very poor) to 20 (exceptional).
 * The limits live in HUMAN_RULES (rules.ts).
 *
 * Each attribute adds its value to every skill linked to it (see skills.ts).
 *
 * To add an attribute: add an entry below. The key (e.g. `strength`) is the id
 * used in code; `name`, `short` and `description` are shown to the player.
 * The order here is the order attributes (and skill groups) are displayed.
 */

export interface AttributeDef {
  name: string;
  /** Three-letter label for compact displays. */
  short: string;
  description: string;
}

export const ATTRIBUTES = {
  strength: {
    name: 'Strength',
    short: 'STR',
    description:
      'Physical power and toughness. Affects health, how much you can carry, close combat and resisting trauma.',
  },
  speed: {
    name: 'Speed',
    short: 'SPD',
    description: 'Agility and quickness of body: reacting, dodging, climbing and swimming.',
  },
  intelligence: {
    name: 'Intelligence',
    short: 'INT',
    description: 'Knowledge and problem solving: technical and medical.',
  },
  perception: {
    name: 'Perception',
    short: 'PER',
    description: 'Keen eyes and steady hands: aiming and moving unseen.',
  },
  mental: {
    name: 'Mental',
    short: 'MEN',
    description: 'Strength of mind and personality: withstanding stress and handling people.',
  },
  luck: {
    name: 'Luck',
    short: 'LCK',
    description: 'Fortune. Nudges many random outcomes in your favour. Has no skills of its own.',
  },
} as const satisfies Record<string, AttributeDef>;

export type AttributeId = keyof typeof ATTRIBUTES;

export const ATTRIBUTE_IDS = Object.keys(ATTRIBUTES) as AttributeId[];
