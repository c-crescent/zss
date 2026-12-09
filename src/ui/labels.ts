import type { ConstructionMaterial, InfectionSite, ItemCategoryId } from '@/content';
import type { GeneratorStatus, InfectionStage, TimeSlot } from '@/sim';

/**
 * Player-facing wording for game ids that don't carry their own name in
 * src/content. (Content such as attributes, skills and genders has a `name`
 * field; use that instead.)
 */

/** The ids keep their old names (saves and code use them); only the words shown changed. */
export const SLOT_LABEL: Record<TimeSlot, string> = {
  morning: 'Dawn',
  afternoon: 'Noon',
  evening: 'Dusk',
  night: 'Dark',
};

/** A small picture for each time slot, shown next to its name on the clock. */
export const SLOT_EMOJI: Record<TimeSlot, string> = {
  morning: '🌅',
  afternoon: '☀️',
  evening: '🌇',
  night: '🌙',
};

export const STAT_LABEL = {
  health: 'Health',
  stamina: 'Stamina',
  hunger: 'Hunger',
  thirst: 'Thirst',
  stress: 'Stress',
  trauma: 'Trauma',
  encumbrance: 'Encumbrance',
  level: 'Level',
  experience: 'XP',
} as const;

/** How each survivor need is recovered, for its tooltip (facts only; the numbers are in docs/survival.md and base.md). */
export const NEED_RECOVERY = {
  health:
    'Use medicine: click the health bar for “Heal until full”, click it in their items, or they use it on their own when health drops below 20. A Clinic makes medicine heal more, and heals a little on every rest at the base.',
  stamina:
    'Rest an idle survivor with the Rest button (twice as much at a base with a Sleeping Area), or eat a Fine or Excellent Meal.',
  hunger:
    'Eat food. Click the hunger bar for “Eat until full”; they also eat on their own at 20 or less. A Dining Area makes food restore more.',
  thirst:
    'Drink or eat items that restore thirst. Click the thirst bar for “Drink until full”; they also drink on their own at 20 or less. A Dining Area makes them restore more.',
  stress:
    'Eat a Fine or Excellent Meal, eat anything at a base with a Kitchen, or rest at a base with a level 2 Sleeping Area or a Latrine & Showers. Resting alone doesn’t ease it.',
  trauma:
    'Use medicine (they do so on their own when trauma is full), or rest at a base with a level 2 Clinic, or a level 2 Latrine & Showers for a hot shower.',
} as const;

/** An icon for each construction material, for the base's at-a-glance counts. */
export const MATERIAL_ICON: Record<ConstructionMaterial, string> = {
  wood: '🪵',
  components: '🔩',
  machineParts: '⚙️',
  electronicParts: '🔌',
};

/** Why the base has no electricity, by Generator status (the Power tooltip). */
export const POWER_OFF: Record<GeneratorStatus, string> = {
  none: 'No electricity: build a Generator to power the base.',
  off: 'No electricity: the Generator is switched off.',
  empty: 'No electricity: the Generator is out of fuel. Feed it Gas Cans in the base panel.',
  running: 'The Generator is running.',
};

/** Plural names for item categories, for filters and menus ("Food", not "Foods"). */
export const CATEGORY_PLURAL: Record<ItemCategoryId, string> = {
  consumable: 'Consumables',
  material: 'Materials',
  weapon: 'Weapons',
  food: 'Food',
  medicine: 'Medicine',
  vehicle: 'Vehicles',
};

/** The stages of an infection, as shown (never by colour alone). */
export const INFECTION_STAGE_LABEL: Record<InfectionStage, string> = {
  bitten: 'Bitten',
  feverish: 'Feverish',
  critical: 'Critical',
};

/** Where a bite landed, as a phrase: "Bitten on the leg", "Bitten in the side". */
export const BITE_SITE_PHRASE: Record<InfectionSite, string> = {
  arm: 'on the arm',
  leg: 'on the leg',
  body: 'in the side',
};
