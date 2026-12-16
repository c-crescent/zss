import type { ReactNode } from 'react';
import type { LocationTypeId } from '@/content';

/**
 * Every kind of location as a silhouette, about 160 wide with the ground at
 * y = 0. Coloured by the sky it stands under: `--art-body`, `--art-edge` (lit
 * sides and trim) and `--art-window` (see the sky-* classes in index.css).
 */
const BUILDINGS: Record<LocationTypeId, ReactNode> = {
  campsite: (
    <>
      <path fill="var(--art-body)" d="M8 0L48-62 88 0z" />
      <path fill="var(--art-edge)" d="M48-62L88 0H70z" />
      <path fill="var(--art-window)" d="M48-40L60 0H36z" />
      <path fill="var(--art-body)" d="M92 0l28-42L150 0z" />
      <path fill="var(--art-edge)" d="M120-42L150 0h-13z" />
      <path
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M48-62l-4-9M48-62l5-8M8 0L-4 3M140-70V0M100-78l40 8"
      />
      <path fill="var(--art-edge)" d="M102-77l36 7-3 14-9-5-6 7-8-8-8 4z" />
    </>
  ),
  garage: (
    <>
      <path fill="var(--art-body)" d="M6 0v-66h148V0z" />
      <path fill="var(--art-edge)" d="M0-66h160v-9H0zM28-92h86v15H28z" />
      <path fill="var(--art-window)" opacity=".85" d="M18 0v-46h56V0z" />
      <path stroke="var(--art-body)" strokeWidth="4" d="M18-36h56M18-25h56M18-14h56" />
      <path fill="var(--art-edge)" d="M88 0v-46h54V0z" />
      <path stroke="var(--art-body)" strokeWidth="3" d="M88-36h54M88-25h54M88-14h54" />
      <path fill="var(--art-body)" d="M120 0v-9l8-3 6-9h19l8 10 7 2V0z" />
    </>
  ),
  supermarket: (
    <>
      <path fill="var(--art-body)" d="M0 0v-76h160V0z" />
      <path fill="var(--art-edge)" d="M-3-76h166v-8H-3zM30-108h100v26H30z" />
      <path fill="var(--art-window)" d="M10-42h38v28H10zM112-42h38v28h-38z" />
      <path fill="var(--art-window)" opacity=".7" d="M58 0v-44h44V0z" />
      <path
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M80-44V0M29-42v28M131-42v28M10-40l38 24M112-18l38-22"
      />
      <path fill="var(--art-edge)" d="M4-50h152l5-10H-1z" />
      <path
        fill="none"
        stroke="var(--art-edge)"
        strokeWidth="2.5"
        d="M128-2h22l5-15h-30zM128-2l-6-20h-6"
      />
    </>
  ),
  gasStation: (
    <>
      <path fill="var(--art-body)" d="M90 0v-56h66V0z" />
      <path fill="var(--art-window)" d="M98-42h22v22H98z" />
      <path fill="var(--art-edge)" d="M126 0v-42h20V0zM-4-86h104v15H-4z" />
      <path fill="var(--art-body)" d="M8 0v-72h7V0zM76 0v-72h7V0z" />
      <path fill="var(--art-edge)" d="M34 0v-40h22V0z" />
      <path fill="var(--art-window)" d="M38-35h14v11H38z" />
      <path fill="none" stroke="var(--art-edge)" strokeWidth="2.5" d="M56-30c12 0 2 22 12 20" />
      <path fill="var(--art-body)" d="M118-56v-52h4v52zM108-118h26v22h-26z" />
    </>
  ),
  policeStation: (
    <>
      <path fill="var(--art-body)" d="M0 0v-70h46v-28h68v28h46V0z" />
      <path fill="var(--art-edge)" d="M-3-70h49v-6H-3zM114-70h49v-6h-49zM42-98h76v-8H42z" />
      <path
        fill="var(--art-window)"
        d="M10-54h12v20H10zM28-54h12v20H28zM120-54h12v20h-12zM138-54h12v20h-12z"
      />
      <path fill="var(--art-edge)" d="M66 0v-38h28V0zM80-92l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" />
      <path stroke="var(--art-body)" strokeWidth="2" d="M16-54v20M34-54v20M126-54v20M144-54v20" />
      <path stroke="var(--art-edge)" strokeWidth="3" d="M80-106v-30" />
      <path fill="var(--art-edge)" d="M80-136c12-5 16 5 28 0v14c-12 5-16-5-28 0z" />
    </>
  ),
  pharmacy: (
    <>
      <path fill="var(--art-body)" d="M4 0v-70h152V0z" />
      <path fill="var(--art-edge)" d="M0-70h160v-9H0zM58-118h44v39H58z" />
      <path fill="var(--art-window)" d="M75-112h10v9h9v10h-9v9H75v-9h-9v-10h9z" />
      <path fill="var(--art-window)" d="M14-44h44v30H14zM102-44h44v30h-44z" />
      <path fill="var(--art-window)" opacity=".7" d="M66 0v-44h28V0z" />
      <path fill="var(--art-edge)" d="M8-52h144l5-9H3z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M80-44V0M36-44v30M124-44v30M14-40l44 22M102-18l44-24"
      />
    </>
  ),
  hardwareStore: (
    <>
      <path
        fill="var(--art-body)"
        d="M2 0v-72l26-20v20l26-20v20l26-20v20l26-20v20l26-20v20h26V0z"
      />
      <path fill="var(--art-edge)" d="M2-64h156v7H2zM92 0v-46h54V0z" />
      <path fill="var(--art-window)" d="M14-44h60v28H14z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M34-44v28M54-44v28M92-36h54M92-26h54M92-16h54"
      />
      <path fill="var(--art-edge)" d="M112-122h34v12h-9v22h-13v-22h-12zM60-14h30V0H60z" />
    </>
  ),
  school: (
    <>
      <path fill="var(--art-body)" d="M0 0v-60h52v-22h56v22h52V0z" />
      <path fill="var(--art-body)" d="M64-82v-26l16-16 16 16v26z" />
      <path fill="var(--art-edge)" d="M-3-60h55v-7H-3zM108-60h55v-7h-55zM48-82h64v-7H48z" />
      <path
        fill="var(--art-window)"
        d="M74-106h12v14H74zM8-48h11v16H8zM24-48h11v16H24zM117-48h11v16h-11zM133-48h11v16h-11zM8-24h11v16H8zM24-24h11v16H24zM117-24h11v16h-11zM133-24h11v16h-11zM62-70h10v14H62zM88-70h10v14H88z"
      />
      <path fill="var(--art-edge)" d="M66 0v-34h28V0z" />
      <path fill="none" stroke="var(--art-edge)" strokeWidth="2.5" d="M80-124v-24" />
      <path fill="var(--art-edge)" d="M80-148c10-5 14 4 26 0v13c-12 4-16-5-26 0z" />
    </>
  ),
  hospital: (
    <>
      <path fill="var(--art-body)" d="M34 0v-116h74V0zM0 0v-52h34V0zM108 0v-52h52V0z" />
      <path fill="var(--art-edge)" d="M30-116h82v-7H30zM-3-52h37v-6H-3zM108-52h55v-6h-55z" />
      <path fill="var(--art-window)" d="M64-110h14v11h11v13H78v11H64v-11H53v-13h11z" />
      <path
        fill="var(--art-window)"
        d="M42-64h12v12H42zM64-64h12v12H64zM88-64h12v12H88zM42-42h12v12H42zM88-42h12v12H88zM8-38h18v12H8zM116-38h14v12h-14zM138-38h14v12h-14z"
      />
      <path fill="var(--art-edge)" d="M58 0v-34h26V0zM112 0v-16h32l8 9V0z" />
      <path fill="none" stroke="var(--art-body)" strokeWidth="2.5" d="M71-34V0" />
    </>
  ),
  house: (
    <>
      <path fill="var(--art-body)" d="M20 0v-58h108V0z" />
      <path fill="var(--art-body)" d="M8-54l66-46 66 46v7H8zM104-104h14v30h-14z" />
      <path fill="var(--art-edge)" d="M74-100l66 46h-12L74-92zM126 0v-34h30V0z" />
      <path fill="var(--art-window)" d="M32-42h26v22H32zM92-42h24v22H92zM66-74h16v14H66z" />
      <path fill="var(--art-edge)" d="M66 0v-38h18V0z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M45-42v22M32-31h26M92-38l24 14"
      />
      <path
        fill="var(--art-edge)"
        d="M-8 0v-18h5V0zM2 0v-18h5V0zM-10-14h20v4h-20zM134 0v-12h4V0z"
      />
    </>
  ),
  farm: (
    <>
      <path fill="var(--art-body)" d="M14 0v-52l14-30 34-16 34 16 14 30V0z" />
      <path fill="var(--art-edge)" d="M62-98l34 16 14 30h-7L91-78 62-92zM122 0v-86h28V0z" />
      <path fill="var(--art-body)" d="M122-86c2-18 26-18 28 0z" />
      <path fill="var(--art-window)" d="M52-74h20v16H52z" />
      <path fill="var(--art-edge)" d="M42 0v-44h40V0z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="3.5"
        d="M42-44l40 44M82-44L42 0M62-44V0M122-64h28M122-42h28M122-20h28"
      />
      <path
        fill="none"
        stroke="var(--art-edge)"
        strokeWidth="3"
        d="M-14 0v-20M-2 0v-20M-18-14H12"
      />
    </>
  ),
  warehouse: (
    <>
      <path fill="var(--art-body)" d="M-4 0v-64l84-28 84 28V0z" />
      <path fill="var(--art-edge)" d="M-8-62l88-30 88 30v-9L80-101-8-71z" />
      <path fill="var(--art-edge)" d="M10 0v-42h40V0zM60 0v-42h40V0z" />
      <path fill="var(--art-window)" opacity=".8" d="M110 0v-42h40V0z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="3"
        d="M10-32h40M10-21h40M10-10h40M60-32h40M60-21h40M60-10h40M110-32h40"
      />
      <path fill="var(--art-window)" d="M64-74h32v10H64z" />
      <path fill="var(--art-body)" d="M118 0v-14h12V0zM132 0v-9h12V0z" />
    </>
  ),
  restaurant: (
    <>
      <path fill="var(--art-body)" d="M6 0v-60h148V0z" />
      <path fill="var(--art-edge)" d="M2-60h156v-8H2zM112-68V-128h34v60z" />
      <path fill="var(--art-window)" d="M14-40h62v24H14zM104-40h42v24h-42z" />
      <path fill="var(--art-window)" opacity=".7" d="M82 0v-42h16V0z" />
      <path fill="var(--art-edge)" d="M8-46h144l6-10H2z" />
      <path
        fill="none"
        stroke="var(--art-window)"
        strokeWidth="3.5"
        d="M122-120v12c0 5 7 5 7 0v-12M125.500-120v42M138-78v-42c-6 4-5 18 0 20"
      />
      <path fill="none" stroke="var(--art-body)" strokeWidth="3" d="M34-40v24M55-40v24M125-40v24" />
    </>
  ),
  militaryOutpost: (
    <>
      <path fill="var(--art-body)" d="M66 0c0-62 84-62 88 0z" />
      <path fill="var(--art-edge)" d="M66 0c0-62 84-62 88 0h-9c-4-50-66-50-70 0z" />
      <path fill="var(--art-window)" d="M100 0v-26h20V0z" />
      <path
        fill="var(--art-body)"
        d="M10 0l7-76h6L16 0zM50 0l-7-76h-6l7 76zM6-76h48v7H6zM10-102h40v26H10zM4-102l26-14 26 14z"
      />
      <path fill="var(--art-window)" d="M18-96h24v12H18z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="2.5"
        d="M14-30h32M16-54h28M16-28l26-26M44-28L18-54"
      />
      <path
        fill="var(--art-edge)"
        d="M56 0c0-10 16-10 16 0zM74 0c0-10 16-10 16 0zM64-8c0-10 18-10 18 0zM134 0c0-10 16-10 16 0z"
      />
      <path
        fill="none"
        stroke="var(--art-edge)"
        strokeWidth="2.5"
        d="M146-38v-76M140-104h12M142-94h8"
      />
    </>
  ),
  sportingGoodsStore: (
    <>
      <path fill="var(--art-body)" d="M0 0v-72h160V0z" />
      <path fill="var(--art-edge)" d="M-3-72h166v-8H-3z" />
      <path fill="var(--art-edge)" d="M62-80V-120h36v40z" />
      <circle cx="80" cy="-100" r="14" fill="var(--art-window)" />
      <path
        fill="none"
        stroke="var(--art-edge)"
        strokeWidth="2.5"
        d="M66-100h28M80-114v28M70-110c6 6 6 14 0 20M90-110c-6 6-6 14 0 20"
      />
      <path fill="var(--art-window)" d="M10-46h46v32H10zM104-46h46v32h-46z" />
      <path fill="var(--art-window)" opacity=".7" d="M64 0v-46h32V0z" />
      <path
        fill="none"
        stroke="var(--art-body)"
        strokeWidth="4"
        d="M20-16l18-28M44-16V-42M114-16c10-4 22-16 24-28M130-16l14-26"
      />
      <path fill="none" stroke="var(--art-body)" strokeWidth="3" d="M80-46V0" />
      <path fill="var(--art-edge)" d="M4-52h152l5-9H-1z" />
    </>
  ),
};

/** A special location: a door in a hillside, the same before and after it's scouted. */
const BUNKER = (
  <>
    <path fill="var(--art-body)" d="M-24 0c24-40 60-62 104-62S160-40 184 0z" />
    <path fill="var(--art-edge)" d="M36 0v-40l10-12h68l10 12V0z" />
    <path fill="var(--art-body)" d="M50 0v-34l8-8h44l8 8V0z" />
    <path fill="var(--art-window)" d="M74-30h12v5H74z" />
    <path fill="none" stroke="var(--art-edge)" strokeWidth="3" d="M80-42V0M56-20h48" />
    <path
      fill="none"
      stroke="var(--art-edge)"
      strokeWidth="3"
      d="M140-38v-64M130-92h20M134-80h12"
    />
    <path fill="var(--art-edge)" d="M20-54h14v10H20z" />
  </>
);

export function Building({ type }: { type: LocationTypeId | null }) {
  return type ? BUILDINGS[type] : BUNKER;
}
