import type { ReactNode } from 'react';
import { ITEMS, type ItemId } from '@/content';

/**
 * Weapons as thick ink silhouettes (a 100x100 box, in the current text
 * colour): the sign a survivor is known by on the board and on their own page.
 */
const EMBLEMS = {
  baton: (
    <>
      <path strokeWidth="9" d="M18 82L82 18" />
      <path strokeWidth="8" d="M40 60l15 15" />
    </>
  ),
  machete: (
    <>
      <path fill="currentColor" stroke="none" d="M34 58L70 14c10-6 18 2 14 12L46 70z" />
      <path strokeWidth="11" d="M34 68L16 86" />
      <path strokeWidth="5" d="M28 54l20 20" />
    </>
  ),
  club: (
    <>
      <path strokeWidth="5" d="M74 12L34 76" />
      <path strokeWidth="9" d="M76 9L66 25" />
      <path fill="currentColor" stroke="none" d="M40 72l-8 14c-10 3-20-1-22-8l22-12z" />
    </>
  ),
  crossbow: (
    <>
      <path strokeWidth="8" d="M20 84L74 26" />
      <path strokeWidth="6" d="M40 16c22-6 46 18 42 42" />
      <path strokeWidth="2.5" d="M40 16l10 36 32 6" />
      <path strokeWidth="3" d="M50 52l38-40M88 12l-11 3M88 12l-2 11" />
    </>
  ),
  hammer: (
    <>
      <path strokeWidth="8" d="M22 86L60 40" />
      <path fill="currentColor" stroke="none" d="M42 22l16-12 34 28-12 16-10-8-6 4-18-14z" />
    </>
  ),
  pistol: (
    <>
      <path fill="currentColor" stroke="none" d="M14 30h68v17H50l-4 10H36l-9 27H11l9-34-6-4z" />
      <path strokeWidth="4" d="M44 56c8 0 10-4 10-9" />
    </>
  ),
  bow: (
    <>
      <path strokeWidth="7" d="M30 12c46 10 62 34 58 62" />
      <path strokeWidth="2.5" d="M30 12l58 62" />
      <path strokeWidth="4" d="M16 84L78 24M80 22l-14 2M80 22l-2 14" />
    </>
  ),
  axe: (
    <>
      <path strokeWidth="8" d="M20 88L64 28" />
      <path fill="currentColor" stroke="none" d="M54 24l14-12c12 2 22 14 22 28-10 2-22 0-30-6z" />
    </>
  ),
  knives: (
    <>
      <path fill="currentColor" stroke="none" d="M18 62L44 14l8 6-20 46zM44 72L76 28l8 8-26 42z" />
      <path strokeWidth="7" d="M24 64l-8 18M50 76L36 92" />
    </>
  ),
  rifle: (
    <>
      <path
        fill="currentColor"
        stroke="none"
        d="M8 74l18-18 8 2L84 14l6 6-42 46-8 0-18 20c-8 2-14-4-14-12z"
      />
    </>
  ),
  fist: (
    <path
      fill="currentColor"
      stroke="none"
      d="M30 44V28c0-6 9-6 10 0v-5c0-6 10-6 11 0v4c1-6 11-5 11 1v6c2-5 11-4 11 2v24c0 12-7 18-9 24v12H36V82c-3-8-16-15-18-28-1-9 7-13 12-10z"
    />
  ),
} satisfies Record<string, ReactNode>;

type Emblem = keyof typeof EMBLEMS;

/** Weapons that don't look like the usual one of their type. */
const BY_WEAPON: Partial<Record<ItemId, Emblem>> = {
  screwdriver: 'knives',
  kitchenKnife: 'machete',
  machete: 'machete',
  katana: 'machete',
  galatine: 'machete',
  golfClub: 'club',
  shovel: 'club',
  hatchet: 'axe',
  fireAxe: 'axe',
  pickaxe: 'axe',
  throwingAxes: 'axe',
  birdOfPrey: 'axe',
  sledgehammer: 'hammer',
  throwingKnives: 'knives',
  javelins: 'knives',
  pistolCrossbow: 'crossbow',
  crossbow: 'crossbow',
  compoundCrossbow: 'crossbow',
  spearGun: 'crossbow',
  blowgun: 'baton',
  nailGun: 'pistol',
  redRain: 'rifle',
  flareGun: 'pistol',
  compactPistol: 'pistol',
  servicePistol: 'pistol',
  pistol: 'pistol',
  revolver: 'pistol',
  magnumRevolver: 'pistol',
  firstAmendment: 'pistol',
};
const BY_TYPE = { melee: 'baton', ranged: 'bow', firearm: 'rifle' } as const;

function emblemFor(item: ItemId | null): Emblem {
  if (!item) return 'fist';
  const def = ITEMS[item];
  return BY_WEAPON[item] ?? ('weaponType' in def ? BY_TYPE[def.weaponType] : 'fist');
}

/** Just the drawing, for use inside another SVG. */
export function WeaponShape({ item }: { item: ItemId | null }) {
  return (
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      {EMBLEMS[emblemFor(item)]}
    </g>
  );
}

/** A weapon's silhouette; `null` is a fist (bare-handed). */
export function WeaponEmblem({ item, className }: { item: ItemId | null; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <WeaponShape item={item} />
    </svg>
  );
}
