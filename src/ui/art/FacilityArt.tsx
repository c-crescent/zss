import type { ReactNode } from 'react';
import type { FacilityId } from '@/content';

/** Each facility as a small silhouette scene: ground at y = 86 in a 100x100 box. */
const ROOMS: Record<FacilityId, ReactNode> = {
  staticDefence: (
    <>
      <path d="M4 86V44l8-12 8 12v42zM24 86V38l8-12 8 12v48zM44 86V44l8-12 8 12v42zM64 86V38l8-12 8 12v48zM84 86V44l8-12 8 12v42z" />
      <path className="room-line" d="M0 56h100M0 72h100" />
      <path className="room-stroke" d="M0 22c12-12 18 8 30-2s18 10 32 0 20 8 38-4" />
    </>
  ),
  parkingArea: (
    <>
      <path d="M6 78V62l14-5 12-17h34l16 17 14 5v16z" />
      <path className="room-glow" d="M36 46h12v12H28zM53 46h11l9 12H53z" />
      <circle cx="26" cy="78" r="9" />
      <circle cx="76" cy="78" r="9" />
      <path className="room-stroke" d="M86 30V12h12M86 22h8" />
    </>
  ),
  clinic: (
    <>
      <path d="M8 86V58h84v28h-7V74H15v12zM12 46h22l8 12H12z" />
      <path className="room-glow" d="M60 10h14v12h12v14H74v12H60V36H48V22h12z" />
    </>
  ),
  sleepingArea: (
    <>
      <path d="M8 86V18h6v22h72V18h6v68h-6V74H14v12z" />
      <path className="room-glow" d="M18 32h18v8H18zM18 64h18v8H18z" />
      <path d="M38 34h46v6H38zM38 66h46v6H38z" />
    </>
  ),
  workshop: (
    <>
      <path d="M6 60h88v8H84v18h-7V68H23v18h-7V68H6zM30 60V48l-12-6v-6h54v6L54 48v12z" />
      <path className="room-glow" d="M66 10l22 8-3 8-9-3-12 12-5-5 10-12z" />
    </>
  ),
  watchtower: (
    <>
      <path d="M34 86l6-44h20l6 44h-6l-2-14H42l-2 14zM28 22h44v22H28zM22 22L50 6l28 16z" />
      <path className="room-glow" d="M34 27h14v10H34z" />
      <path className="room-line" d="M42 66l14-16M58 66L44 50" />
      <path className="room-glow" opacity=".5" d="M48 27L4 16v30l44-9z" />
    </>
  ),
  kitchen: (
    <>
      <path d="M22 44h56v22c0 8-5 12-12 12H34c-7 0-12-4-12-12zM14 46h8v7h-8zM78 46h8v7h-8zM18 36h64v6H18zM44 29h12v7H44z" />
      <path
        className="room-glow"
        d="M38 80c-2 8 4 10 12 10s14-2 12-10c-3 4-5 2-6-2-2 4-5 5-6 0-2 5-8 6-12 2z"
      />
      <path className="room-stroke" d="M36 24c-4-6 4-8 0-15M62 24c-4-6 4-8 0-15" />
    </>
  ),
  diningArea: (
    <>
      <path d="M8 56h84v8H82v22h-7V64H25v22h-7V64H8z" />
      <path
        className="room-glow"
        d="M22 46h22c0 6-4 9-11 9s-11-3-11-9zM56 46h22c0 6-4 9-11 9s-11-3-11-9z"
      />
      <path className="room-stroke" d="M33 40c-4-6 4-8 0-15M67 40c-4-6 4-8 0-15" />
    </>
  ),
  garden: (
    <>
      <path d="M0 78h100v22H0z" />
      <path
        className="room-leaf"
        d="M20 78V50c-12 0-14-10-14-14 12 0 14 8 14 14 0-8 4-14 14-14 0 8-6 14-14 14M50 78V38c-14 0-16-12-16-16 14 0 16 10 16 16 0-10 4-16 16-16 0 10-6 16-16 16M80 78V50c-12 0-14-10-14-14 12 0 14 8 14 14 0-8 4-14 14-14 0 8-6 14-14 14"
      />
    </>
  ),
  well: (
    <>
      <path d="M22 86V58h56v28zM26 58V28h6v30zM68 58V28h6v30zM14 30L50 8l36 22z" />
      <path className="room-stroke" d="M50 28v12" />
      <path className="room-glow" d="M43 40h14l-2 13H45z" />
      <path className="room-line" d="M22 68h56M22 77h56M40 58v10M58 68v9" />
    </>
  ),
  trainingArea: (
    <>
      <path d="M46 4h6v12h-6z" />
      <path d="M36 16h26c5 0 6 4 6 8v34c0 6-4 9-9 9H39c-5 0-9-3-9-9V24c0-4 1-8 6-8z" />
      <path className="room-line" d="M30 30h38M30 50h38" />
      <path d="M8 82h6v-6h5v16h-5v-4H8zM92 82h-6v-6h-5v16h5v-4h6zM19 81h62v5H19z" />
    </>
  ),
  generator: (
    <>
      <path d="M12 80V38h76v42zM20 80h12v6H20zM68 80h12v6H68zM64 38V20h8v18z" />
      <path className="room-glow" d="M48 42L32 62h12l-4 16 20-22H47l5-14z" />
      <path className="room-line" d="M66 48h16M66 56h16M66 64h16" />
      <path className="room-stroke" d="M68 16c-6-6 4-8-2-14" />
    </>
  ),
  latrine: (
    <>
      <path d="M14 86V12h6v74zM14 12h40v6H14zM44 18h18l8 12H36z" />
      <path
        className="room-stroke"
        d="M40 38l-4 12M50 38v14M60 38l4 12M42 58l-3 10M52 58v12M62 58l4 10"
      />
      <path d="M26 82h52v6H26z" />
    </>
  ),
  logistics: (
    <>
      <path d="M6 86V10h6v76zM88 86V10h6v76zM6 34h88v5H6zM6 60h88v5H6zM6 82h88v5H6z" />
      <path className="room-glow" d="M18 18h18v16H18zM58 44h24v16H58z" />
      <path d="M40 22h16v12H40zM18 46h14v14H18zM36 50h16v10H36zM20 68h26v14H20zM52 72h18v10H52z" />
    </>
  ),
};

/**
 * What a facility looks like, black on its background (`--room-sky`, also used
 * for the lines cut into it; `--room-glow` lights its lamps and flames).
 * `wide` stands it to the right of a low, wide panel, clear of the caption.
 */
export function FacilityArt({ id, wide = false }: { id: FacilityId; wide?: boolean }) {
  return (
    <svg
      viewBox={wide ? '-150 2 270 98' : '-30 -2 160 102'}
      preserveAspectRatio={wide ? 'xMaxYMax meet' : 'xMidYMax slice'}
      className="scene overflow-visible text-(--art-ink)"
      style={{ background: 'var(--room-sky, var(--color-room))' }}
      aria-hidden
    >
      <rect
        x="-900"
        y="-100"
        width="1100"
        height="200"
        fill="url(#ink-dots)"
        mask="url(#dots-mask)"
      />
      <path d="M-900 86h1100v40h-1100z" fill="currentColor" />
      <g fill="currentColor">{ROOMS[id]}</g>
    </svg>
  );
}
