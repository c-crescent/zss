import { useCallback, useRef, useState, type ReactNode } from 'react';

/**
 * The frame every drawing sits in, and the marks they share: flat skies,
 * halftone dots and turning rays. Scenes are drawn larger than they are shown,
 * and the frame picks how much to show for the shape of its panel, so a tall
 * panel adds sky instead of cropping the subject.
 */

/** How to frame a scene, in its own units. */
export interface Framing {
  /** The y of the bottom edge. */
  bottom: number;
  /** The bottom edge in a tall, narrow panel, where what lies over the drawing stacks up. */
  tallBottom?: number;
  /** The x to centre on, and the one to use in a wide, small panel. */
  centre: number;
  wideCentre?: number;
  /** The x to centre on in a slim band across a sheet, where the title covers the left. */
  bandCentre?: number;
  /** The narrowest and widest view. */
  minWidth: number;
  maxWidth: number;
  /** How much height has to show when there's room. */
  height: number;
}

/** The dots and their fade, used by every scene. Rendered once, at the top of the app. */
export function ArtDefs() {
  const dots = (id: string, colour: string, r: number, opacity: number) => (
    <pattern
      id={id}
      width="7"
      height="7"
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(30)"
    >
      <circle cx="3.5" cy="3.5" r={r} fill={colour} opacity={opacity} />
    </pattern>
  );
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        {dots('ink-dots', 'black', 2.3, 0.42)}
        {dots('bone-dots', 'var(--art-bone)', 1.2, 0.22)}
        <linearGradient id="dots-ramp" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".25" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <mask id="dots-mask" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#dots-ramp)" />
        </mask>
      </defs>
    </svg>
  );
}

/** A picture filling its (positioned) parent. Decorative: the words are always beside it. */
export function Scene({
  framing,
  className = '',
  children,
}: {
  framing: Framing;
  className?: string;
  children: ReactNode;
}) {
  const [shape, setShape] = useState({ ratio: 1.5, small: false });
  const observer = useRef<ResizeObserver | null>(null);
  const measure = useCallback((svg: SVGSVGElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!svg || typeof ResizeObserver !== 'function') return;
    observer.current = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (!box?.height) return;
      const next = {
        ratio: Math.round((box.width / box.height) * 100) / 100,
        small: box.width < 700,
      };
      setShape((was) => (was.ratio === next.ratio && was.small === next.small ? was : next));
    });
    observer.current.observe(svg);
  }, []);

  const { ratio, small } = shape;
  const { centre, wideCentre = centre, bandCentre = centre, minWidth, maxWidth, height } = framing;
  const bottom = ratio < 0.8 ? (framing.tallBottom ?? framing.bottom) : framing.bottom;
  const width = Math.min(maxWidth, Math.max(minWidth, height * ratio));
  const x = (ratio > 5 ? bandCentre : ratio > 1.6 && small ? wideCentre : centre) - width / 2;
  return (
    <svg
      ref={measure}
      className={`scene ${className}`}
      viewBox={`${x} ${bottom - width / ratio} ${width} ${width / ratio}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** One flat colour behind everything, far past the edges of any view. */
export function Sky({ fill }: { fill: string }) {
  return <rect x="-1400" y="-1200" width="3800" height="2400" fill={fill} />;
}

/** Print dots, denser towards the ground. */
export function Halftone({ height, dots = 'ink' }: { height: number; dots?: 'ink' | 'bone' }) {
  return (
    <rect
      x="-1400"
      width="3800"
      height={height}
      fill={dots === 'ink' ? 'url(#ink-dots)' : 'url(#bone-dots)'}
      mask="url(#dots-mask)"
    />
  );
}

const RAY_ANGLES = Array.from({ length: 12 }, (_, i) => i * (Math.PI / 6));

/** Wide rays turning slowly about a point. */
export function Rays({
  x,
  y,
  fill,
  opacity = 0.5,
}: {
  x: number;
  y: number;
  fill: string;
  opacity?: number;
}) {
  const at = (angle: number) =>
    `${(x + 900 * Math.cos(angle)).toFixed(1)} ${(y + 900 * Math.sin(angle)).toFixed(1)}`;
  return (
    <g
      className="art-rays"
      style={{ transformOrigin: `${x}px ${y}px` }}
      fill={fill}
      opacity={opacity}
    >
      {RAY_ANGLES.map((a) => (
        <path key={a} d={`M${x} ${y}L${at(a)}L${at(a + 0.24)}z`} />
      ))}
    </g>
  );
}
