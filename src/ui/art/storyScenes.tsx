import type { ReactNode } from 'react';
import type { StoryId, StorySceneId } from '@/content';
import { Person, Zed } from './figures';
import { Halftone, Rays, Scene, Sky, type Framing } from './Scene';
import { scatter, times } from './repeat';
import { RuinsScene } from './scenes';

/**
 * The picture behind each story (src/content/narrative.ts), one per entry.
 * The captions cover most of the sky, and all of it on a phone held upright,
 * so what each story is about stands low: between y 340 and 560, and x 200 to
 * 600, with the button over the right end of the ground.
 */
const PAGE: Framing = { bottom: 560, centre: 400, minWidth: 420, maxWidth: 1100, height: 500 };

/** A broken skyline along the horizon. */
const SKYLINE =
  'M-900 560V430h570v-40h60v30h80v-70h50v50h70v-30h90v40h60v-90h46v70h64v-40h80v60h70v-80h54v50h76v-30h90v60h80v-100h50v70h90v-40h800v190z';

/** Day 10: a plane passes low over the base, and it's raining paper. */
function LeafletsScene() {
  return (
    <Scene framing={PAGE}>
      <Sky fill="var(--art-home)" />
      <Rays x={430} y={430} fill="var(--art-home-ray)" />
      <circle cx="430" cy="430" r="104" fill="var(--art-bone)" />
      <Halftone height={560} />
      <path fill="var(--art-sand-far)" d={SKYLINE} />
      <g transform="translate(440 384) rotate(-5)" fill="var(--art-ink)">
        <path d="M-114-8C-60-24 40-26 78-18c22 4 34 12 34 22s-16 14-42 15h-90c-40-2-76-12-94-21z" />
        <path d="M-114-4l-12-52h24l30 42zM-134-14h52v7h-52zM-44-31h108l8 9H-52z" />
        <path d="M14-27h34c8 0 10 14 0 14H14z" />
        <path stroke="var(--art-ink)" strokeWidth="3" d="M53-46v50" />
        <path d="M-58 14l-34 20 5 4 44-21z" />
        <path
          fill="var(--art-lamp)"
          d="M82-13l17 6v6H80zM56-11h9v9h-9zM36-11h9v9h-9zM16-11h9v9h-9zM-4-10h9v9h-9zM-24-9h9v9h-9z"
        />
      </g>
      <path
        fill="var(--art-ink)"
        d="M-900 506H0c100-18 220-20 330-12 120 8 240 12 360 4l1200 8v60H-900z"
      />
      <g fill="var(--art-bone)">
        {times(90, (i) => {
          // Thickest behind the plane, where they were dropped.
          const trail = i % 3 === 0;
          const x = trail ? 130 + scatter(i) * 230 : -150 + scatter(i) * 1100;
          const y = trail ? 350 + scatter(i * 3) * 130 : -330 + scatter(i * 3) * 810;
          const size = 0.7 + scatter(i * 7) * 0.6;
          return (
            <path
              key={i}
              transform={`translate(${x} ${y}) rotate(${scatter(i * 5) * 180}) scale(${size})`}
              d={i % 2 ? 'M-7-5L8-7 7 5-8 7z' : 'M-8-2L6-6 9 1-5 5z'}
            />
          );
        })}
        {times(16, (i) => (
          <path
            key={i}
            transform={`translate(${-100 + i * 66 + scatter(i) * 40} ${520 + scatter(i * 3) * 26})`}
            d="M-9 0l14-3 6 4-15 3z"
          />
        ))}
      </g>
    </Scene>
  );
}

/** Day 20: a leaflet nailed to the gate with a question on it, and strangers on the rise behind. */
function OtherReadersScene({ framing = PAGE }: { framing?: Framing }) {
  return (
    <Scene framing={framing}>
      <Sky fill="var(--art-choice-2)" />
      <Rays x={470} y={400} fill="var(--art-bone)" opacity={0.16} />
      <Halftone height={560} />
      <path
        fill="var(--art-shed)"
        d="M-900 440c400-30 900-40 1180-34 130 2 210-26 330-18 200 12 700 30 1300 40v140H-900z"
      />
      <g className="text-(--art-shed-line)">
        {[416, 450, 482, 534, 568].map((x, i) => (
          <Person key={x} pose="wait" x={x} y={412} scale={0.44 + (i % 2) * 0.05} />
        ))}
      </g>
      <g fill="var(--art-shed-line)">
        {times(60, (i) => (
          <path
            key={i}
            d={`M${i * 46 - 900} 960V${418 + scatter(i) * 16}l20-${8 + scatter(i * 3) * 8} 21 ${6 + scatter(i * 5) * 8}V960z`}
          />
        ))}
      </g>
      <path fill="var(--art-shed-board)" d="M-900 446h2800v20H-900zM-900 526h2800v20H-900z" />
      <g transform="translate(296 442) rotate(-5)">
        <path fill="var(--art-ink)" opacity=".6" d="M-52-64H66V96H-52z" />
        <path fill="var(--art-bone)" d="M-60-74H58V84l-18 4-22-5-24 6-28-6-26 5z" />
        <g fill="var(--art-ink)">
          <path d="M-46-46h90v9h-90zM-38-32h74v9h-74z" />
          <path d="M-46-12h90v5h-90zM-46-2h62v5h-62z" />
          <circle cx="0" cy="-62" r="5" />
        </g>
        <path
          fill="none"
          stroke="var(--art-shed)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M-46 32c6-14 10-12 8 0 8-12 12-10 11 1 8-10 13-9 12 1 6-8 12-10 14-2M8 26c10-6 14 6 24-2M-44 60c8-10 14 4 22-5s14 5 22-4M16 48c2-12 20-10 18 1-2 8-10 6-10 15M24 74v1"
        />
      </g>
    </Scene>
  );
}

/** Day 30: an empty sky, and the dead coming in over the fields. */
function NoPlanesScene() {
  return (
    <Scene framing={PAGE}>
      <Sky fill="var(--art-grave-sky)" />
      <circle cx="420" cy="420" r="112" fill="var(--art-red)" />
      <Halftone height={560} />
      <path
        fill="var(--art-grave-hill)"
        d="M-900 462c500-10 800-24 1100-22s500 8 700 4l1000 10v120H-900z"
      />
      <g stroke="var(--art-ink)" fill="none">
        {[-250, -70, 110, 560, 740, 920].map((x) => (
          <path key={x} strokeWidth="5" d={`M${x} 470V330M${x - 22} 346h44`} />
        ))}
        <path
          strokeWidth="2.5"
          d="M-272 346q90 26 180 0t180 0M88 346q60 20 90 92M538 346q90 26 180 0t180 0"
        />
      </g>
      {/* Far off, a few at a time, all the way along the horizon. */}
      <g className="text-(--art-ink)">
        {times(26, (i) => (
          <Zed
            key={i}
            i={i * 3 + 1}
            x={-160 + i * 44 + scatter(i) * 26}
            y={452 + scatter(i * 3) * 10}
            scale={0.3 + scatter(i * 5) * 0.12}
          />
        ))}
        {times(11, (i) => (
          <Zed
            key={i}
            i={i * 5 + 2}
            x={-120 + i * 104 + scatter(i * 3) * 40}
            y={494 + scatter(i) * 12}
            scale={0.62 + scatter(i * 7) * 0.14}
          />
        ))}
        {[-60, 236, 690, 860].map((x, i) => (
          <Zed key={x} i={i * 7 + 1} x={x} y={552} scale={1.25 + scatter(i) * 0.2} />
        ))}
      </g>
      <path fill="var(--art-ink)" d="M-900 546c600-10 1800-10 2800 0v20H-900z" />
    </Scene>
  );
}

/** Where the trucks are on the hill road: x, y and how near. */
const ON_THE_ROAD = [
  [232, 392, 0.42],
  [276, 388, 0.5],
  [326, 390, 0.58],
  [382, 398, 0.68],
  [446, 408, 0.8],
  [518, 416, 0.92],
  [600, 420, 1.04],
] as const;

/** Day 40: before dawn, a line of headlights coming over the northern hills, with gunfire among them. */
function LightsScene() {
  return (
    <Scene framing={PAGE}>
      <Sky fill="var(--art-night)" />
      <Rays x={420} y={430} fill="var(--art-night-ray)" />
      <g fill="var(--art-bone)">
        {times(70, (i) => (
          <circle
            key={i}
            cx={-150 + scatter(i) * 1100}
            cy={-340 + scatter(i * 3) * 660}
            r={0.9 + scatter(i * 7) * 1.3}
          />
        ))}
      </g>
      <Halftone height={560} />
      <path
        fill="var(--art-night-hill)"
        d="M-900 440c300 0 620-30 820-62 110-18 190 26 280-2 110-34 180-30 280 0 100 28 160-18 280-6 260 24 600 60 1200 70v130H-900z"
      />
      {/* The road over the hill, with the trucks' wheels on it. */}
      <path
        fill="none"
        stroke="var(--art-night-ray)"
        strokeWidth="9"
        strokeLinecap="round"
        d="M150 420c40-12 80-22 130-21 70 1 120 18 180 28 60 11 130 18 240 18 200 0 500 10 900 20"
      />
      {ON_THE_ROAD.map(([x, y, s], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path fill="var(--art-lamp)" opacity=".28" d="M0-4l-92 14v22L0 8z" />
          <path fill="var(--art-ink)" d="M2 18v-24l6-4h12v-16h44v44z" />
          <circle r="10" fill="var(--art-lamp)" opacity=".35" />
          <circle r="4.5" fill="var(--art-lamp)" />
          <circle cx="4" cy="6" r="3" fill="var(--art-lamp)" />
          {i % 3 === 1 && (
            <path fill="var(--art-amber)" d="M40-30l-9-5 6-1-9-9 11 5 1-11 4 11 9-6-5 9 9 2-9 3z" />
          )}
        </g>
      ))}
      <path
        fill="var(--art-ink)"
        d="M-900 520c400-10 800-34 1090-40 120-2 220 46 340 50s700 10 1360 10v40H-900z"
      />
      <g className="text-(--art-ink)">
        <Person pose="wait" x={262} y={484} scale={0.92} />
        {times(9, (i) => (
          <Zed
            key={i}
            i={i * 5 + 3}
            x={400 + i * 56 + scatter(i) * 20}
            y={540 + (i % 2) * 8}
            scale={0.62 + scatter(i * 3) * 0.2}
          />
        ))}
      </g>
    </Scene>
  );
}

/** A covered army truck facing left, its wheels on y = 0: about 190 long. */
const Truck = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path fill="var(--art-lamp)" opacity=".5" d="M6-36l-120 20v28L6-22z" />
    <g fill="var(--art-ink)">
      <path d="M2-12v-34l8-6h22l10-34h34v74z" />
      <path d="M82-18v-82c30-12 78-12 108 0v82z" />
      <path d="M0-20h194v10H0z" />
    </g>
    <path fill="var(--art-bone)" d="M39-54l7-24h20v24z" />
    <path
      fill="none"
      stroke="var(--art-sand-far)"
      strokeWidth="3"
      d="M104-102v78M128-106v82M152-105v80M174-102v78"
    />
    <circle cx="5" cy="-30" r="6" fill="var(--art-lamp)" />
    <g fill="var(--art-ink)" stroke="var(--art-sand-far)" strokeWidth="3">
      <circle cx="30" cy="-12" r="14" />
      <circle cx="118" cy="-12" r="14" />
      <circle cx="160" cy="-12" r="14" />
    </g>
  </g>
);

/** Day 50: the trucks at the gate at dawn, and a woman with a clipboard. The winning story's page, and a won run's. */
export function RoadNorthScene() {
  return (
    <Scene framing={PAGE}>
      <Sky fill="var(--art-amber)" />
      <Rays x={330} y={430} fill="var(--art-lamp)" opacity={0.4} />
      <circle cx="330" cy="430" r="112" fill="var(--art-bone)" />
      <Halftone height={560} />
      <path
        fill="var(--art-sand)"
        d="M-900 440c300 0 600-40 860-50 160-6 220 40 360 40s260-60 420-54c200 8 500 60 1160 64v130H-900z"
      />
      <path fill="var(--art-sand-far)" d="M-900 484c600-14 1800-20 2800-6v90H-900z" />
      {/* The rest of the line, back along the road. */}
      <Truck x={806} y={482} scale={0.62} />
      <Truck x={690} y={486} scale={0.72} />
      <Truck x={556} y={492} scale={0.86} />
      <Truck x={372} y={502} scale={1.05} />
      <path fill="var(--art-ink)" d="M-900 500c700-8 1900-8 2800 2v70H-900z" />
      <g className="text-(--art-ink)">
        <Person pose="wait" x={238} y={506} scale={0.95} />
        <g transform="translate(316 506) scale(.95)">
          <Person pose="wait" x={0} y={0} scale={1} />
          {/* Her ponytail and clipboard. */}
          <path fill="currentColor" d="M5-98c12 0 14 12 9 22-1-8-4-12-9-14z" />
          <path
            fill="var(--art-bone)"
            stroke="currentColor"
            strokeWidth="3"
            d="M-25-68l19-5 6 24-19 5z"
          />
        </g>
      </g>
      <g fill="var(--art-ink)">
        {times(13, (i) => (
          <path key={i} d={`M${-118 + i * 24} 520V${416 - (i % 2) * 8}l9-12 9 12v104z`} />
        ))}
        <path d="M-900 436h1088v7H-900zM-900 474h1088v7H-900z" />
      </g>
    </Scene>
  );
}

const ART: Record<StoryId, () => ReactNode> = {
  intro: RuinsScene,
  day10: LeafletsScene,
  day20: () => <OtherReadersScene />,
  day30: NoPlanesScene,
  day40: LightsScene,
  day50: RoadNorthScene,
};

export function StoryScene({ story }: { story: StoryId }) {
  const Art = ART[story];
  return <Art />;
}

/**
 * The pictures story events share (StorySceneId). Their buttons run along the
 * bottom, so the page reaches further down than a story's: what each is about
 * stands between y 330 and 540, with plain ground below.
 */
const EVENT_PAGE: Framing = {
  bottom: 660,
  tallBottom: 780,
  centre: 440,
  minWidth: 420,
  maxWidth: 1100,
  height: 560,
};

/** A plank wall from `from` to `to`, standing on y = 560. */
const Planks = ({ from, to }: { from: number; to: number }) => (
  <g fill="var(--art-ink)">
    {times(Math.round((to - from) / 24), (i) => (
      <path key={i} d={`M${from + i * 24} 566V${402 - scatter(i + from) * 14}l10-11 11 11v164z`} />
    ))}
    <path d={`M${from} 430H${to}v9H${from}zM${from} 510H${to}v9H${from}z`} />
  </g>
);

/** Outside the gate at night, seen past its bars: somebody, a couple with a boy, or a box. */
function GateScene({ what = 'person' }: { what?: 'person' | 'family' | 'box' }) {
  return (
    <Scene framing={EVENT_PAGE}>
      <Sky fill="var(--art-night)" />
      <Rays x={460} y={420} fill="var(--art-night-ray)" />
      <circle cx="560" cy="250" r="42" fill="var(--art-bone)" />
      <Halftone height={660} />
      <path
        fill="var(--art-night-hill)"
        d="M-900 490c500-24 1000-30 1400-18s900 10 1400 26v200H-900z"
      />
      <path fill="var(--art-lamp)" opacity=".3" d="M376 560l34-190h104l40 190z" />
      <g className="text-(--art-ink)">
        {what === 'person' && <Person pose="wait" x={462} y={556} scale={1.35} />}
        {what === 'family' && (
          <>
            <Person pose="wait" x={412} y={556} scale={1.35} />
            <Person pose="wait" x={462} y={556} scale={0.95} />
            <Person pose="wait" x={512} y={556} scale={1.28} />
          </>
        )}
      </g>
      {what === 'box' && (
        <g>
          <path fill="var(--art-sand)" d="M410 480h104v78H410z" />
          <path fill="var(--art-sand-far)" d="M410 480h104v16H410z" />
          <path
            fill="none"
            stroke="var(--art-bone)"
            strokeWidth="5"
            d="M462 480v78M410 524h104M462 480c-26-26-36-4 0 0 36-4 26-26 0 0"
          />
        </g>
      )}
      <g stroke="var(--art-ink)" strokeWidth="6" fill="none">
        {times(8, (i) => (
          <path key={i} d={`M${368 + i * 27} 566V388`} />
        ))}
        <path strokeWidth="9" d="M360 396h200M360 520h200" />
      </g>
      <Planks from={-904} to={352} />
      <Planks from={568} to={1888} />
      <path fill="var(--art-ink)" d="M-900 556h2800v600H-900z" />
    </Scene>
  );
}

/** An old radio on a shelf, its dial lit. */
function RadioScene() {
  return (
    <Scene framing={EVENT_PAGE}>
      <Sky fill="var(--art-house)" />
      <Rays x={440} y={440} fill="var(--art-siege)" opacity={0.6} />
      <Halftone height={660} />
      <g fill="none" stroke="var(--art-amber)" strokeWidth="5" strokeLinecap="round">
        {[26, 48, 70].map((r) => (
          <path key={r} d={`M${560 - r * 0.7} ${300 - r * 0.7}a${r} ${r} 0 0 1 ${r * 1.4} 0`} />
        ))}
        <path stroke="var(--art-ink)" strokeWidth="6" d="M520 400l40-96" />
      </g>
      <circle cx="560" cy="302" r="6" fill="var(--art-ink)" />
      <g transform="translate(300 392)">
        <rect width="290" height="158" rx="12" fill="var(--art-ink)" />
        <rect x="14" y="14" width="262" height="130" rx="6" fill="var(--art-sand-far)" />
        <circle cx="82" cy="79" r="50" fill="var(--art-ink)" />
        {times(5, (i) => (
          <path
            key={i}
            stroke="var(--art-sand-far)"
            strokeWidth="5"
            d={`M${82 - 38 + Math.abs(i - 2) * 8} ${55 + i * 12}H${82 + 38 - Math.abs(i - 2) * 8}`}
          />
        ))}
        <rect x="150" y="32" width="112" height="38" fill="var(--art-lamp)" />
        {times(9, (i) => (
          <path
            key={i}
            stroke="var(--art-ink)"
            strokeWidth="2.5"
            d={`M${160 + i * 11.5} 38v${i % 4 === 0 ? 16 : 9}`}
          />
        ))}
        <path stroke="var(--art-red)" strokeWidth="4" d="M218 34v34" />
        <g fill="var(--art-bone)" stroke="var(--art-ink)" strokeWidth="5">
          <circle cx="176" cy="106" r="17" />
          <circle cx="236" cy="106" r="17" />
        </g>
        <path stroke="var(--art-ink)" strokeWidth="5" d="M176 106l-8-11M236 106l11-7" />
      </g>
      <path fill="var(--art-ink)" d="M-900 550h2800v16H-900z" />
      <path fill="var(--art-ruin-near)" d="M-900 566h2800v600H-900z" />
    </Scene>
  );
}

/** The street beyond the wall, with a thread of smoke over the roofs, or a truck left across it. */
function StreetScene({ smoke = false, truck = false }: { smoke?: boolean; truck?: boolean }) {
  return (
    <Scene framing={EVENT_PAGE}>
      <Sky fill="var(--art-amber)" />
      <Rays x={450} y={470} fill="var(--art-lamp)" opacity={0.45} />
      <Halftone height={660} />
      {smoke && (
        <path
          fill="none"
          stroke="var(--art-sand-far)"
          strokeWidth="11"
          strokeLinecap="round"
          d="M520 400c-8-40 14-60 6-100s14-70 4-120 18-90 8-160 20-200 10-400"
        />
      )}
      <path transform="translate(0 -40)" fill="var(--art-sand-far)" d={SKYLINE} />
      <g fill="var(--art-ink)">
        {/* Houses on both sides, closing in on the far end of the street. */}
        <path d="M-900 580V300h1010l30 34h60l14 40h40v50h30v156z" />
        <path d="M1900 580V290H800l-34 40h-58l-16 46h-40v54h-34v150z" />
      </g>
      <g fill="var(--art-lamp)">
        <path d="M60 366h26v34H60zM112 366h22v34h-22zM760 372h26v36h-26z" />
      </g>
      <path fill="var(--art-sand)" d="M284 580l90-120h170l74 120z" />
      <g stroke="var(--art-ink)" strokeWidth="5" opacity=".5">
        <path d="M458 468v12M457 494v18M455 528v26" />
      </g>
      <g className="text-(--art-ink)">
        <Zed i={1} x={truck ? 340 : 424} y={truck ? 512 : 480} scale={0.34} />
        {!truck && <Zed i={6} x={492} y={492} scale={0.42} />}
      </g>
      {truck && <Truck x={408} y={516} scale={0.8} />}
      <path fill="var(--art-ink)" d="M-900 572h2800v600H-900z" />
    </Scene>
  );
}

/** Inside the base in the evening: two people at a table, one lamp. */
function InsideScene() {
  return (
    <Scene framing={EVENT_PAGE}>
      <Sky fill="var(--art-home)" />
      <Rays x={446} y={330} fill="var(--art-home-ray)" />
      <Halftone height={660} />
      <g stroke="var(--art-house)" strokeWidth="3" opacity=".5">
        {times(28, (i) => (
          <path key={i} d={`M${-340 + i * 58} -900V560`} />
        ))}
      </g>
      <path fill="none" stroke="var(--art-ink)" strokeWidth="4" d="M446-900V306" />
      <path fill="var(--art-lamp)" opacity=".5" d="M410 336L270 560h352L482 336z" />
      <path fill="var(--art-ink)" d="M446 298l40 40h-80z" />
      <circle cx="446" cy="342" r="10" fill="var(--art-lamp)" />
      <g className="text-(--art-ink)">
        <Person pose="wait" x={334} y={560} scale={1.35} />
        <Person pose="wave" x={566} y={560} scale={1.35} />
      </g>
      <g fill="var(--art-ink)">
        <path d="M378 492h140v12H378zM390 504h10v58h-10zM496 504h10v58h-10z" />
        <path d="M424 470h16v22h-16zM452 478h22v14h-22z" />
      </g>
      <path fill="var(--art-house)" d="M-900 558h2800v600H-900z" />
    </Scene>
  );
}

const EVENT_ART: Record<StorySceneId, () => ReactNode> = {
  gate: () => <GateScene />,
  family: () => <GateScene what="family" />,
  box: () => <GateScene what="box" />,
  radio: RadioScene,
  street: () => <StreetScene />,
  inside: InsideScene,
  smoke: () => <StreetScene smoke />,
  truck: () => <StreetScene truck />,
  leaflet: () => <OtherReadersScene framing={EVENT_PAGE} />,
};

export function StoryEventScene({ scene }: { scene: StorySceneId }) {
  const Art = EVENT_ART[scene];
  return <Art />;
}
