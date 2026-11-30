import type { ConstructionMaterial } from '@/content';
import type { TimeSlot } from '@/sim';

/**
 * Player-facing wording for game ids that don't carry their own name in
 * src/content. (Content such as attributes, skills and genders has a `name`
 * field; use that instead.)
 */

export const SLOT_LABEL: Record<TimeSlot, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
};

/** A small picture for each time slot, shown next to its name on the clock. */
export const SLOT_EMOJI: Record<TimeSlot, string> = {
  morning: '☀️',
  afternoon: '⛅',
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
