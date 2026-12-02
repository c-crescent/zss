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
