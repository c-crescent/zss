/**
 * RAIDER TYPES
 *
 * Who is behind a raid on the base. Each raid rolls one type (by `weight`,
 * from its own stream, so when it comes and its baseline strength are
 * unchanged). A raid's strength is the baseline (EVENT_RULES.raid) times the
 * type's `strength`; the rest of the numbers say what else it does. The rules
 * that apply them are in src/sim/events/run.ts. The Watchtower shows the type
 * of a raid it sees coming, except those marked `unseen`.
 *
 * Fields (all optional except the first four; leave out for "no change"):
 *   - strength:      × the baseline strength
 *   - wallShare:     the share of the attack the Static Defence can take (the rest
 *                    goes straight to the defenders); 1 = all of it
 *   - wallLoss:      Static Defence lost for each point it absorbs (1 = normal)
 *   - wearMultiplier: durability each point costs a defender's weapon
 *   - fightMultiplier / nightFightMultiplier: × each defender's fight score (the
 *                    night one only at night, on top)
 *   - trauma:        trauma every defender gains if the base holds
 *   - steals:        stacks the raiders carry off whole from base storage, by item
 *                    category (random ones; weapons never stack, so one weapon is
 *                    one item), if the base holds
 *   - unseen:        the Watchtower never sees them coming
 */

import type { ItemCategoryId } from './items';

export interface RaiderTypeDef {
  name: string;
  emoji: string;
  weight: number;
  description: string;
  strength: number;
  wallShare?: number;
  wallLoss?: number;
  wearMultiplier?: number;
  fightMultiplier?: number;
  nightFightMultiplier?: number;
  trauma?: number;
  steals?: Partial<Record<ItemCategoryId, number>>;
  unseen?: boolean;
}

export const RAIDER_TYPES = {
  bandits: {
    name: 'Bandits',
    emoji: '🔫',
    weight: 18,
    description: 'Ordinary armed thieves. Nothing special.',
    strength: 1,
  },
  looters: {
    name: 'Looters',
    emoji: '🎒',
    weight: 15,
    description:
      'Much weaker, but they come for supplies: if the base holds, they carry off a weapon, a stack of medicine and two stacks of food from storage.',
    strength: 0.6,
    steals: { weapon: 1, medicine: 1, food: 2 },
  },
  marauders: {
    name: 'Marauders',
    emoji: '💥',
    weight: 11,
    description: 'Heavily armed: 30% stronger, and the defenders’ weapons wear out 50% faster.',
    strength: 1.3,
    wearMultiplier: 1.5,
  },
  snipers: {
    name: 'Snipers',
    emoji: '🎯',
    weight: 9,
    description:
      'Shoot over the wall: 40% of the attack ignores the Static Defence, and the defenders are shaken (+1 trauma).',
    strength: 1,
    wallShare: 0.6,
    trauma: 1,
  },
  arsonists: {
    name: 'Arsonists',
    emoji: '🔥',
    weight: 9,
    description: 'Burn the fortifications: the Static Defence loses twice as much.',
    strength: 1,
    wallLoss: 2,
  },
  ambushers: {
    name: 'Ambushers',
    emoji: '👁️',
    weight: 9,
    description: 'Weaker (20% less), but they come with no warning, even from a Watchtower.',
    strength: 0.8,
    unseen: true,
  },
  nightRaiders: {
    name: 'Night raiders',
    emoji: '🌙',
    weight: 9,
    description: 'Strike in the dark: at night the defenders fight 20% worse.',
    strength: 1,
    nightFightMultiplier: 0.8,
  },
  fanatics: {
    name: 'Fanatics',
    emoji: '⛓️',
    weight: 6,
    description:
      '30% stronger, and what they do to the defenders stays with them (+1 trauma if the base holds).',
    strength: 1.3,
    trauma: 1,
  },
  mercenaries: {
    name: 'Mercenaries',
    emoji: '🪖',
    weight: 5,
    description:
      'Trained professionals: 50% stronger, the defenders fight 10% worse and their weapons wear 25% faster.',
    strength: 1.5,
    fightMultiplier: 0.9,
    wearMultiplier: 1.25,
  },
  bikers: {
    name: 'Bikers',
    emoji: '🏍️',
    weight: 9,
    description: 'Fast and hard to pin down: 10% weaker, but the defenders fight 15% worse.',
    strength: 0.9,
    fightMultiplier: 0.85,
  },
} as const satisfies Record<string, RaiderTypeDef>;

export type RaiderTypeId = keyof typeof RAIDER_TYPES;

export const RAIDER_TYPE_IDS = Object.keys(RAIDER_TYPES) as RaiderTypeId[];
