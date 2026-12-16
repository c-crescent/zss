import type { LocationTypeId, ZombieTierId } from '@/content';
import { Building } from './buildings';
import { Hand, Zed } from './figures';
import { Halftone, Rays, Scene } from './Scene';
import { scatter, times } from './repeat';

/** How a place's danger is drawn: its sky, and how many of the dead are in the street. */
const DANGER: Record<ZombieTierId, { sky: string; crowd: number }> = {
  none: { sky: 'sky-none', crowd: 0 },
  few: { sky: 'sky-low', crowd: 1 },
  moderate: { sky: 'sky-low', crowd: 3 },
  many: { sky: 'sky-high', crowd: 6 },
  excessive: { sky: 'sky-overrun', crowd: 8 },
  overwhelming: { sky: 'sky-overrun', crowd: 10 },
};

interface PlaceArtProps {
  type: LocationTypeId | null;
  /** The horde's size once it's known; null keeps the place in the dark, with a question mark. */
  zombies: ZombieTierId | null;
  /** A horde is loose here: a red sky and a street full of them, whatever was known before. */
  alerted?: boolean;
  /** The big panel (and a place's own page). */
  big?: boolean;
  /** Anything steady about the place, so two of a kind don't look the same. */
  seed: string;
}

/**
 * A location as a picture. What can be seen is only what the player knows: an
 * unscouted place is a dark shape, a scouted one has its horde standing
 * around and a sky that reddens with its size.
 */
export function PlaceArt({ type, zombies, alerted = false, big = false, seed }: PlaceArtProps) {
  const n = [...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const known = alerted || zombies !== null;
  const { sky, crowd } = alerted
    ? { sky: 'sky-overrun', crowd: 10 }
    : zombies
      ? DANGER[zombies]
      : { sky: 'sky-unknown', crowd: 0 };
  const width = big ? 600 : 300;
  const height = big ? 400 : 190;
  const ground = height - (big ? 70 : 16);
  const scale = big ? 2.5 : 1.16;
  return (
    <Scene
      className={sky}
      framing={
        big
          ? { bottom: 400, centre: 300, minWidth: 350, maxWidth: 760, height: 365 }
          : { bottom: 190, centre: 150, minWidth: 215, maxWidth: 560, height: 165 }
      }
    >
      <rect x="-900" y="-1200" width="2800" height="2400" fill="var(--art-sky)" />
      {big ? (
        <Rays x={300} y={190} fill="var(--art-ray)" opacity={0.55} />
      ) : (
        known && (
          <circle
            cx={width * (0.3 + scatter(n) * 0.5)}
            cy={height * 0.6}
            r="46"
            fill="var(--art-bone)"
            opacity=".85"
          />
        )
      )}
      <Halftone height={height} dots={known ? 'ink' : 'bone'} />
      <g className="art-zoom">
        <g transform={`translate(${width / 2 - 80 * scale} ${ground}) scale(${scale})`}>
          <Building type={type} />
        </g>
        <path d={`M-900 ${ground}H1900V${height + 40}H-900z`} fill="var(--art-body)" />
        {!known && (
          <text
            x={width / 2}
            y={ground - 14 * (big ? 2 : 1)}
            textAnchor="middle"
            fontFamily="var(--font-display)"
            fontSize={big ? 180 : 84}
            fill="var(--art-bone)"
            opacity=".9"
          >
            ?
          </text>
        )}
        <g className="text-(--art-ink)">
          {big
            ? times(crowd && crowd + 1, (i) => (
                <Zed
                  key={i}
                  i={i * 5 + 1}
                  x={20 + ((i + 0.5) / (crowd + 1)) * 560}
                  y={ground + 18 + (i % 2) * 12}
                  scale={1.45 + scatter(i) * 0.25}
                />
              ))
            : times(crowd, (i) => (
                <Zed
                  key={i}
                  i={i * 5 + (n % 7)}
                  x={34 + ((i + 0.5) / crowd) * 232}
                  y={ground + 12 + (i % 2) * 7}
                  scale={0.88 + scatter(i + n) * 0.24}
                />
              ))}
          {big &&
            crowd >= 8 &&
            times(9, (i) => (
              <Hand
                key={i}
                i={i}
                x={24 + i * 69}
                y={height - 34}
                scale={1.15 + scatter(i * 3) * 0.4}
                tilt={(scatter(i * 7) - 0.5) * 34}
              />
            ))}
        </g>
      </g>
    </Scene>
  );
}
