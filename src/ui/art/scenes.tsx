import type { NpcAttitudeId } from '@/content';
import { Hand, Person, Zed, type Pose } from './figures';
import { Halftone, Rays, Scene, Sky, type Framing } from './Scene';
import { scatter, times } from './repeat';
import { WeaponShape } from './WeaponEmblem';

/**
 * The picture on each screen: the base, the caravan, whoever is at the door,
 * the workshop, the building site, the ruined city and the graves. Most are
 * drawn 400x300; the middle 250 by the bottom 180 always shows.
 */

const USUAL: Framing = { bottom: 300, centre: 200, minWidth: 270, maxWidth: 560, height: 190 };
/** A band along the top of a wide sheet. */
const band = (centre: number, minWidth: number, height: number, wideCentre = centre): Framing => ({
  bottom: 150,
  centre,
  wideCentre,
  minWidth,
  maxWidth: 1300,
  height,
});

/** The whole house from fence to roof, even in the slim band along the top of the base's sheet, where it stands clear of the name. */
const BASE: Framing = {
  bottom: 300,
  centre: 200,
  bandCentre: 60,
  minWidth: 270,
  maxWidth: 2400,
  height: 205,
};

/** The base at dusk, behind its fence. Under a red sky, with the dead at the fence, when a horde is coming. */
export function BaseScene({ hordeComing }: { hordeComing: boolean }) {
  return (
    <Scene framing={BASE}>
      <Sky fill={hordeComing ? 'var(--art-siege)' : 'var(--art-dusk)'} />
      <Rays
        x={205}
        y={190}
        fill={hordeComing ? 'var(--art-siege-ray)' : 'var(--art-dusk-ray)'}
        opacity={0.45}
      />
      <Halftone height={300} />
      <g fill="var(--art-house)">
        <path d="M120 262v-76l78-52 78 52v76z" />
        <path d="M246 160v-40h16v52z" />
        <path d="M70 262l8-96h30l8 96h-7l-3-34H80l-3 34zM62 130h62v38H62zM54 130l39-24 39 24z" />
        <path d="M-1300 262h2800v40h-2800z" />
      </g>
      <path fill="var(--art-ink)" d="M110 190l88-60 88 60v9l-88-58-88 58zM54 130l39-24 39 24z" />
      <path fill="var(--art-amber)" d="M142 200h30v26h-30zM224 200h30v26h-30zM72 138h18v15H72z" />
      <path
        stroke="var(--art-ink)"
        strokeWidth="4"
        d="M142 216l30-12M224 205l30 14M157 200v26M239 200v26"
      />
      <path fill="var(--art-amber)" opacity=".3" d="M72 138L-60 96v96l132-39z" />
      <path fill="var(--art-amber)" opacity=".85" d="M187 262v-36h24v36z" />
      <g fill="var(--art-ink)">
        {times(140, (i) => (
          <path key={i} d={`M${i * 20 - 1304} 280v-36l7-10 7 10v36z`} />
        ))}
        <path d="M-1300 252h2800v5h-2800zM-1300 268h2800v5h-2800z" />
      </g>
      {hordeComing && (
        <g className="text-(--art-ink)">
          {times(8, (i) => (
            <Zed key={i} i={i * 5 + 1} x={i * 56 + 6} y={306} scale={0.74 + scatter(i) * 0.2} />
          ))}
        </g>
      )}
    </Scene>
  );
}

/** A trader's convoy against a low sun. */
export function CaravanScene() {
  return (
    <Scene framing={USUAL}>
      <Sky fill="var(--art-sand)" />
      <circle cx="262" cy="178" r="62" fill="var(--art-bone)" opacity=".9" />
      <Halftone height={300} />
      <path
        fill="var(--art-sand-far)"
        d="M-600 236H0l70-34 60 22 84-40 92 46 94-26 600 30v66H-600z"
      />
      <path fill="var(--art-sand-near)" d="M-600 262h1600v40H-600z" />
      <g fill="var(--art-sand-near)">
        <path d="M76 252v-62c30-16 76-16 104 0v62zM184 252v-44h26l18 22 10 4v18z" />
        <path d="M262 256v-34c18-9 44-9 60 0v34zM326 256v-24h14l12 12 6 3v9z" />
      </g>
      <path fill="var(--art-bone)" d="M192 214h15l12 16h-27z" />
      <path
        stroke="var(--art-sand-far)"
        strokeWidth="3"
        fill="none"
        d="M100 184v66M128 178v72M156 182v68M280 218v36M302 218v36"
      />
      <path fill="var(--art-lamp)" opacity=".6" d="M238 238l80-12v34l-80-14z" />
      <g fill="var(--art-ink)" stroke="var(--art-sand-far)" strokeWidth="3">
        <circle cx="100" cy="256" r="13" />
        <circle cx="158" cy="256" r="13" />
        <circle cx="218" cy="256" r="13" />
        <circle cx="280" cy="259" r="8" />
        <circle cx="340" cy="259" r="8" />
      </g>
      <g className="art-sway">
        <path stroke="var(--art-sand-near)" strokeWidth="4" d="M88 188v-58" />
        <path fill="var(--art-red)" d="M90 130c14-7 20 6 38-1v26c-16 7-24-6-38 1z" />
      </g>
    </Scene>
  );
}

const DOOR: Record<NpcAttitudeId, { wall: string; light: string; pose: Pose }> = {
  friendly: { wall: 'var(--art-door-friendly)', light: 'var(--art-amber)', pose: 'wave' },
  neutral: { wall: 'var(--art-door-neutral)', light: 'var(--art-bone)', pose: 'wait' },
  hostile: { wall: 'var(--art-siege)', light: 'var(--art-door-hostile)', pose: 'aim' },
};

/** Someone alive, standing in a lit doorway: waving, waiting or aiming. */
export function StrangerScene({ attitude }: { attitude: NpcAttitudeId }) {
  const { wall, light, pose } = DOOR[attitude];
  return (
    <Scene framing={{ ...USUAL, wideCentre: 100, height: 250 }}>
      <Sky fill={wall} />
      <Halftone height={300} dots="bone" />
      <path fill="var(--art-ink)" opacity=".55" d="M-900-1200h2800v1502H-900z" />
      <path fill={light} d="M148 276V108h104v168z" />
      <path fill={light} opacity=".3" d="M148 276h104l74 40H74z" />
      <path fill="none" stroke="var(--art-ink)" strokeWidth="9" d="M143 276V103h114v173" />
      <g fill="var(--art-ink)">
        <path d="M252 108l40 16v158l-40-6z" />
        <path d="M0 250h62v60H0zM14 222h40v30H14zM320 236h60v70h-60z" />
        <path d="M-900 284h2800v20H-900z" />
      </g>
      <g className="text-(--art-ink)">
        <Person pose={pose} x={202} y={278} scale={1.5} />
      </g>
    </Scene>
  );
}

const ON_THE_WALL = ['sledgehammer', 'machete', 'fireAxe', 'recurveBow'] as const;

/** The workbench, tools on the wall; sparks fly once something is picked. */
export function WorkshopScene({ busy }: { busy: boolean }) {
  return (
    <Scene framing={USUAL}>
      <Sky fill="var(--art-shed)" />
      <Halftone height={300} />
      <path fill="var(--art-shed-board)" d="M50 92h300v104H50z" />
      <path stroke="var(--art-shed-line)" strokeWidth="3" d="M50 118h300M50 144h300M50 170h300" />
      <g className="text-(--art-ink)">
        {ON_THE_WALL.map((item, i) => (
          <g key={item} transform={`translate(${76 + i * 64} 106) scale(.66)`}>
            <WeaponShape item={item} />
          </g>
        ))}
      </g>
      <path
        fill="var(--art-ink)"
        d="M-600 226h1600v14H-600zM30 240h22v62H30zM348 240h22v62h-22zM156 226v-13l-20-9v-9h94v9l-24 9v13z"
      />
      {busy && (
        <g className="art-sparks" stroke="var(--art-amber)" strokeWidth="4" strokeLinecap="round">
          <path d="M184 188l-16-26M196 186l2-30M208 188l18-24M176 192l-30-12M216 192l32-10" />
        </g>
      )}
    </Scene>
  );
}

/** Bare frames and ladders, for the Build sheet's band. */
export function BuildScene() {
  return (
    <Scene framing={{ ...band(560, 230, 150), centre: 560 }}>
      <Sky fill="var(--art-home)" />
      <Rays x={560} y={130} fill="var(--art-home-ray)" />
      <Halftone height={150} />
      {[-310, -60, 190, 440, 690, 940, 1190].map((x) => (
        <g key={x} transform={`translate(${x} 0)`} fill="none" stroke="var(--art-ink)">
          <path
            strokeWidth="7"
            d="M20 142V64M180 142V64M100 142V36M6 70l94-44 94 44M20 102h160M20 142l80-40M100 142l80-40"
          />
          <path
            strokeWidth="4"
            d="M206 142l14-96M222 142l14-96M209 122h16M212 102h16M215 82h16M218 62h16"
          />
        </g>
      ))}
      <path fill="var(--art-ink)" d="M-900 138h2800v14H-900z" />
    </Scene>
  );
}

/** The city, lost: one person on the rise, the dead all around. The story's page, and a won run's. */
export function RuinsScene() {
  return (
    <Scene framing={{ bottom: 560, centre: 400, minWidth: 420, maxWidth: 1100, height: 500 }}>
      <Sky fill="var(--art-red)" />
      <Rays x={500} y={330} fill="var(--art-red-ray)" />
      <circle cx="500" cy="330" r="118" fill="var(--art-bone)" />
      <Halftone height={560} />
      <path
        fill="var(--art-ruin-far)"
        d="M-300 560V380h90v-70h80v60h60v-90h70V330h60v-60h54v40h40V190l24-20 26 26v130h48v-70h66v90h60v-50l30-16 34 22v60h60V250h50l20-40 22 44v70h56v-90h70v60h50v-36h90v-40h70v90h90v-60h80v276z"
      />
      <path
        fill="var(--art-ruin-near)"
        d="M-300 560V440h120v-60h70v50h110V400h44v-84l30 12 26-34v96h50v-60h64v76h40v30h90v-46l22-20v-26l26 10v76h70v-60h30l12 18v40h60v-84l34-28v22l30-8v90h50v-40h70v26h52v-40h90v60h110v100z"
      />
      <path
        fill="var(--art-ink)"
        d="M-300 490c100 0 200 10 300-4 120-26 220 6 330-10s220-18 470 8h300v80H-300z"
      />
      <path
        stroke="var(--art-ink)"
        strokeWidth="5"
        fill="none"
        d="M96 486V340M70 356h52M640 486V350M614 366h54M96 358c180 70 360 70 544 8"
      />
      <g className="text-(--art-ink)">
        <Person pose="wait" x={404} y={482} scale={0.92} />
        {times(8, (i) => (
          <Zed
            key={i}
            i={i * 5 + 1}
            x={-48 + i * 44}
            y={520 + (i % 2) * 14}
            scale={1 + scatter(i) * 0.3}
          />
        ))}
        {times(7, (i) => (
          <Zed
            key={i}
            i={i * 7 + 2}
            x={590 + i * 48}
            y={526 + (i % 2) * 12}
            scale={1 + scatter(i * 3) * 0.35}
          />
        ))}
        {times(14, (i) => (
          <Hand
            key={i}
            i={i}
            x={-138 + i * 84}
            y={566}
            scale={0.9 + scatter(i * 3) * 0.4}
            tilt={(scatter(i * 7) - 0.5) * 34}
          />
        ))}
      </g>
    </Scene>
  );
}

/** A grave for everyone lost, and a hand that won't stay down. */
export function GravesScene({ count }: { count: number }) {
  const graves = Math.min(9, Math.max(1, count));
  return (
    <Scene framing={USUAL}>
      <Sky fill="var(--art-grave-sky)" />
      <circle cx="212" cy="160" r="66" fill="var(--art-red)" />
      <Halftone height={300} />
      <path
        fill="var(--art-grave-hill)"
        d="M-600 250H0c90-24 170-20 220-16s120 2 180 14h600v56H-600z"
      />
      <g fill="var(--art-ink)">
        {times(graves, (i) => {
          const x = graves === 1 ? 140 : 80 + (i * 250) / (graves - 1);
          const tilt = (scatter(i * 4 + 2) - 0.5) * 16;
          return (
            <g key={i} transform={`translate(${x} ${262 + (i % 2) * 12}) rotate(${tilt})`}>
              <path d="M-5 6v-66h10V6zM-21-46h42v9h-42z" />
              <path d="M-22 8c8-10 36-10 44 0z" />
            </g>
          );
        })}
        <path d="M-600 282h1600v20H-600z" />
      </g>
      <g className="text-(--art-ink)">
        <Hand i={1} x={206} y={286} scale={0.62} tilt={-6} />
      </g>
      <g className="art-sway" fill="var(--art-ink)">
        <path d="M300 208c4-7 13-8 17-2l9 1-8 4c0 8-8 12-16 11l-10 6 3-9z" />
      </g>
    </Scene>
  );
}

const AT_THE_GATE: { pose: Pose; x: number; scale: number }[] = [
  { pose: 'wait', x: 450, scale: 1 },
  { pose: 'wave', x: 520, scale: 0.94 },
  { pose: 'wait', x: 588, scale: 1.05 },
];

/** People waiting between two lines of fence, for recruiting. */
export function GateScene() {
  return (
    <Scene framing={{ ...band(520, 220, 132, 410) }}>
      <Sky fill="var(--art-home)" />
      <Rays x={400} y={120} fill="var(--art-home-ray)" />
      <Halftone height={150} />
      <g className="text-(--art-ink)">
        {AT_THE_GATE.map((p) => (
          <Person key={p.x} pose={p.pose} x={p.x} y={142} scale={p.scale} />
        ))}
      </g>
      <g fill="var(--art-ink)">
        <path d="M-900 138h2800v14H-900z" />
        {times(40, (i) => (
          <path key={`r${i}`} d={`M${640 + i * 22} 150V${70 - (i % 2) * 8}l8-11 8 11v80z`} />
        ))}
        {times(32, (i) => (
          <path key={`l${i}`} d={`M${-300 + i * 22} 150V${92 - (i % 2) * 8}l8-11 8 11v60z`} />
        ))}
      </g>
    </Scene>
  );
}
