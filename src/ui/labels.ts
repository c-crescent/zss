import type {
  ConstructionMaterial,
  EventKindId,
  InfectionSite,
  ItemCategoryId,
  WeatherId,
} from '@/content';
import type { GeneratorStatus, InfectionStage, TimeSlot } from '@/sim';
import type { IconName } from './art/Icon';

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
    'Use medicine: the Heal button beside the bar heals until full, or use one from their items. They also use it on their own when health drops below 20. A Clinic makes medicine heal more, and heals a little on every rest at the base.',
  stamina:
    'Rest an idle survivor with the Rest button (twice as much at a base with a Sleeping Area), or eat a Fine or Excellent Meal.',
  hunger:
    'Eat food. The Eat button beside the bar feeds them until full; they also eat on their own at 20 or less. A Dining Area makes food restore more.',
  thirst:
    'Drink or eat items that restore thirst. The Drink button beside the bar does so until full; they also drink on their own at 20 or less. A Dining Area makes them restore more.',
  stress:
    'Eat a Fine or Excellent Meal, eat anything at a base with a Kitchen, or rest at a base with a level 2 Sleeping Area or a Latrine & Showers. Resting alone doesn’t ease it.',
  trauma:
    'Use medicine (they do so on their own when trauma is full), or rest at a base with a level 2 Clinic, or a level 2 Latrine & Showers for a hot shower.',
} as const;

/** An icon for each construction material, for the base's at-a-glance counts. */
export const MATERIAL_ICON = {
  wood: 'wood',
  components: 'components',
  machineParts: 'gear',
  electronicParts: 'plug',
} as const satisfies Record<ConstructionMaterial, IconName>;

/** An icon for each item category, at the head of an item's row. */
export const CATEGORY_ICON = {
  consumable: 'fuel',
  material: 'wood',
  weapon: 'weapon',
  food: 'food',
  medicine: 'medicine',
  vehicle: 'car',
} as const satisfies Record<ItemCategoryId, IconName>;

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

/** What filling a need does, as the name of its button. */
export const FILL_LABEL = {
  health: 'Heal until full',
  hunger: 'Eat until full',
  thirst: 'Drink until full',
} as const;

export const EVENT_ICON = {
  horde: 'skull',
  raid: 'fight',
  caravan: 'car',
} as const satisfies Record<EventKindId, IconName>;

export const WEATHER_ICON = {
  rain: 'rain',
  heatWave: 'heat',
  coldSnap: 'cold',
  storm: 'storm',
  fog: 'fog',
} as const satisfies Record<WeatherId, IconName>;
