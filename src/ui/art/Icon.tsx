import type { ReactNode } from 'react';

/**
 * The interface icons: 24x24 strokes in the current text colour. Decorative
 * (the words beside them, or the button's label, say what they mean).
 */
const ICONS = {
  scout: (
    <>
      <circle cx="7" cy="15" r="4" />
      <circle cx="17" cy="15" r="4" />
      <path d="M11 15h2M4 13l2-7h3l1 5M20 13l-2-7h-3l-1 5" />
    </>
  ),
  visit: (
    <>
      <path d="M7 3v9l-3 5v3h15v-2c0-2-2-3-5-3l-2-3V3zM4 17h9" />
    </>
  ),
  rest: (
    <>
      <path d="M3 18V7M3 15h18v3M21 15v-2a3 3 0 0 0-3-3h-7v5" />
      <circle cx="7" cy="11" r="1.8" />
    </>
  ),
  heart: (
    <>
      <path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11z" />
    </>
  ),
  stamina: (
    <>
      <path d="M13 3 5 14h6l-1 7 8-11h-6z" />
    </>
  ),
  food: (
    <>
      <path d="M6 6c0-1.5 12-1.5 12 0v12c0 1.5-12 1.5-12 0zM6 6c0 1.5 12 1.5 12 0M6 10.5c0 1.5 12 1.5 12 0" />
    </>
  ),
  water: (
    <>
      <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />
    </>
  ),
  wood: (
    <>
      <ellipse cx="6" cy="12" rx="3" ry="5" />
      <path d="M6 7h12c4 0 4 10 0 10H6M6 11v2M12 10h4" />
    </>
  ),
  components: (
    <>
      <path d="M8 4h8l1 4H7zM10 8v8l2 5 2-5V8M10 12h4M10 15h4" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  plug: (
    <>
      <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />
    </>
  ),
  rain: (
    <>
      <path d="M7 14a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10 1 3.5 3.5 0 0 1 0 7zM8 17l-1 3M13 17l-1 3M18 17l-1 3" />
    </>
  ),
  heat: (
    <>
      <path d="M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
    </>
  ),
  cold: (
    <>
      <path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 3 3-3M9 20l3-3 3 3" />
    </>
  ),
  storm: (
    <>
      <path d="M7 13a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10 1 3.5 3.5 0 0 1 0 7zM13 13l-3 4.5h4L11 22" />
    </>
  ),
  fog: (
    <>
      <path d="M4 7h11M18 7h2M4 12h3M10 12h10M4 17h13" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" />
    </>
  ),
  box: (
    <>
      <path d="M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3z" />
    </>
  ),
  car: (
    <>
      <path d="M3 16v-4l3-1 2-4h7l3 4 3 1v4zM3 16h18" />
      <circle cx="7.5" cy="17" r="2" />
      <circle cx="16.5" cy="17" r="2" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-8 12-8 12 0M16 5a3.5 3.5 0 0 1 0 6M18 14c2 1 3 3 3 6" />
    </>
  ),
  home: (
    <>
      <path d="M3 11l9-7 9 7M6 9v11h12V9M10 20v-6h4v6" />
    </>
  ),
  map: (
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />
    </>
  ),
  bite: (
    <>
      <path d="M4 9c3-6 13-6 16 0M4 15c3 6 13 6 16 0M6 8l1 3 2-4M11 6l1 4 1-4M15 7l2 4 1-3M6 16l1-3 2 4M11 18l1-4 1 4M15 17l2-4 1 3" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12M18 6L6 18" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  skull: (
    <>
      <path d="M12 3c-5 0-8 3.5-8 8 0 3 1.5 4.5 3 5.5V20h10v-3.5c1.5-1 3-2.5 3-5.5 0-4.5-3-8-8-8zM10 20v-3M14 20v-3" />
      <circle cx="9" cy="11.5" r="1.6" />
      <circle cx="15" cy="11.5" r="1.6" />
    </>
  ),
  medicine: (
    <>
      <path d="M4 8h16v11H4zM9 8V5h6v3M12 10.5v6M9 13.5h6" />
    </>
  ),
  weapon: (
    <>
      <path d="M14 4c4-1 6 1 5 4l-9 8-3-3zM8 14l-4 5M5.5 13.5l5 4" />
    </>
  ),
  look: (
    <>
      <path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  fight: (
    <>
      <path d="M5 19L17 5l3-1-1 3L7 21zM4 14l6 6M19 19L13 12M9 9L6 5 4 4l1 3 3 4M20 14l-6 6" />
    </>
  ),
  log: (
    <>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </>
  ),
  ok: (
    <>
      <path d="M4 13l5 5L20 6" />
    </>
  ),
  warn: (
    <>
      <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />
    </>
  ),
  help: (
    <>
      <path d="M7.5 8.5a4.5 4.5 0 1 1 6.6 4c-1.5.8-2.1 1.6-2.1 3M12 20h.01" />
    </>
  ),
  info: (
    <>
      <path d="M6 12h12" />
    </>
  ),
  pen: (
    <>
      <path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />
    </>
  ),
  previous: (
    <>
      <path d="M15 5l-7 7 7 7" />
    </>
  ),
  next: (
    <>
      <path d="M9 5l7 7-7 7" />
    </>
  ),
  cut: (
    <>
      <path d="M4 18L16 4l4 4-9 10zM4 18l-1 3 4-1M9 12l5 5" />
    </>
  ),
  copy: (
    <>
      <path d="M8 8h12v12H8zM4 16V4h12" />
    </>
  ),
  up: (
    <>
      <path d="M12 20V5M5 12l7-7 7 7" />
    </>
  ),
  save: (
    <>
      <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />
    </>
  ),
  grave: (
    <>
      <path d="M7 21V9a5 5 0 0 1 10 0v12M4 21h16M12 9v6M9.5 11.5h5" />
    </>
  ),
  send: (
    <>
      <path d="M4 12h14M13 6l6 6-6 6" />
    </>
  ),
  fuel: (
    <>
      <path d="M5 8l4-4h10v17H5zM9 4v4H5M9 12l6 6M15 12l-6 6" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  className = 'h-[1.15em] w-[1.15em]',
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name]}
    </svg>
  );
}
