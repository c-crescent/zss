import type { MaterialItemDef } from './itemTypes';

/**
 * MATERIALS
 *
 * What facilities are built from (see ../base/facilities.ts). `findWeight`
 * sets how often each comes up when materials are rolled (5:3:1:1): Wood is
 * what facilities need most, Machine and Electronic Parts the least. To add one, copy an entry below: the key is the
 * id used in code and saves. See itemTypes.ts for what every item (and this
 * category) needs, and items.ts, which joins all the item files together.
 */
export const MATERIAL_ITEMS = {
  // Used to build facilities (see facilities.ts).
  wood: {
    name: 'Wood',
    category: 'material',
    description: 'Planks and beams, salvaged or freshly cut.',
    weight: 2,
    value: 2,
    findWeight: 5,
    startingItem: false,
  },
  components: {
    name: 'Components',
    category: 'material',
    description: 'Nails, screws, brackets and hinges.',
    weight: 0.5,
    value: 3,
    findWeight: 3,
    startingItem: false,
  },
  machineParts: {
    name: 'Machine Parts',
    category: 'material',
    description: 'Gears, bearings, belts and pipes.',
    weight: 1,
    value: 8,
    findWeight: 1,
    startingItem: false,
  },
  electronicParts: {
    name: 'Electronic Parts',
    category: 'material',
    description: 'Circuit boards, wiring and switches.',
    weight: 0.3,
    value: 10,
    findWeight: 1,
    startingItem: false,
  },
} as const satisfies Record<string, MaterialItemDef>;
