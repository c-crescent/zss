import type { CSSProperties } from 'react';

/**
 * Silhouettes for the scenes, all in the current text colour: the dead
 * (shambling), hands clawing up, and the living (upright, so nobody mistakes
 * one for the other). About 100 units tall with their feet at y = 0.
 */

const ZEDS = [
  <>
    <ellipse cx="-9" cy="-88" rx="7.5" ry="9.5" transform="rotate(-24 -9 -88)" />
    <path d="M-10-76L10-78 13-60 12-44 7-48 3-42-2-47-8-43z" />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M-8-86L-1-70M-7-71l-16 7-17-5M6-70l-18 14-19 1M-3-46l-5 22 3 23h-7M7-46l8 20-3 12 10 13h-6"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      d="M-40-69l-7-3M-40-69l-7 2M-39-68l-4 6M-31-55l-7-1M-31-55l-6 4"
    />
  </>,
  <>
    <ellipse cx="9" cy="-82" rx="7.5" ry="9.5" transform="rotate(38 9 -82)" />
    <path d="M-12-74L9-77 13-58 10-42 5-47 0-41-5-46-11-42z" />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7-82L0-70M-10-70l-8 17 2 20M9-70l9 14-1 21M-6-45l-3 22 2 22h-7M6-45l5 21-2 23h-7"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      d="M-16-33l-3 7M-16-33l1 7M-15-33l4 6M17-35l-3 7M17-35l1 7M17-35l5 6"
    />
  </>,
  <>
    <ellipse cx="-12" cy="-80" rx="7.5" ry="9" transform="rotate(-48 -12 -80)" />
    <path d="M-12-72L6-80 16-62 14-45 9-50 5-43 0-48-4-44z" />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M-11-80L-2-70M-6-67l-14 14-12 12M11-70l8 15-4 17M2-47l-12 19 2 27h-7M10-47l7 19 10 12 7 12"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      d="M-32-41l-7 2M-32-41l-4 6M-31-40l1 7M15-38l-2 7M15-38l4 6"
    />
  </>,
];

/** A custom property for the animation's offset, so a crowd never moves in step. */
const offset = (i: number) => ({ '--i': i }) as CSSProperties;

/** One of the dead. `i` picks the pose, the way it faces and where its lurch starts. */
export function Zed({ i, x, y, scale }: { i: number; x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${i & 4 ? -scale : scale} ${scale})`}>
      <g className="art-lurch" style={offset((i * 0.37) % 3)} fill="currentColor">
        {ZEDS[i % ZEDS.length]}
      </g>
    </g>
  );
}

/** A hand reaching up from the bottom edge, wrist at y = 0. */
export function Hand({
  i,
  x,
  y,
  scale,
  tilt,
}: {
  i: number;
  x: number;
  y: number;
  scale: number;
  tilt: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${i % 2 ? -scale : scale} ${scale})`}>
      <g className="art-claw" style={offset((i * 0.61) % 3)} fill="currentColor">
        <path d="M-12 30L-10-8C-17-18-19-28-17-38L13-41C17-28 14-16 9-8L13 30z" />
        <path
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="7.5"
          d="M-14-18l-14-12-4-17M-13-37l-7-22 4-17M-4-39l-3-28 6-17M5-39l3-26 8-13M11-34l11-19 9-6"
        />
      </g>
    </g>
  );
}

const PEOPLE = {
  wait: (
    <>
      <ellipse cy="-90" rx="7.5" ry="9" />
      <path d="M-12-78c8-4 16-4 24 0l3 32-4 2H-11l-4-2z" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M-12-74l-5 17 14 6M12-74l5 17-14 4M-6-44l-3 22v22h-5M6-44l3 22v22h5"
      />
    </>
  ),
  wave: (
    <>
      <ellipse cy="-90" rx="7.5" ry="9" />
      <path d="M-12-78c8-4 16-4 24 0l3 32-4 2H-11l-4-2z" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M-12-74l-13-12 2-18M12-74l8 18-2 14M-6-44l-3 22v22h-5M6-44l3 22v22h5"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        d="M-23-104l-4-7M-23-104v-8M-23-104l5-6"
      />
    </>
  ),
  aim: (
    <>
      <ellipse cx="-2" cy="-88" rx="7.5" ry="9" />
      <path d="M-12-77c8-3 16-3 22 1l2 31-4 2H-9l-5-2z" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M-10-72l-22 2M10-72l-18 8-22-4M-6-43l-9 22-3 21h-6M6-43l8 21 3 22h6"
      />
      <path d="M-50-76h21v6h-13l-3 10h-7l2-10z" />
    </>
  ),
};

export type Pose = keyof typeof PEOPLE;

export function Person({ pose, x, y, scale }: { pose: Pose; x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="currentColor">
      {PEOPLE[pose]}
    </g>
  );
}
