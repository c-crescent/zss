import { equippedWeapon, type Human } from '@/sim';
import { Halftone, Rays, Scene, Sky, type Framing } from '../../art/Scene';
import { WeaponShape } from '../../art/WeaponEmblem';
import type { HeartState } from '../../heartbeat';
import { Heartbeat } from './Heartbeat';

// Full class names so Tailwind can find them.
const SKY: Record<HeartState, string> = {
  fighting: 'sky-fighting',
  infected: 'sky-infected',
  resting: 'sky-resting',
  steady: 'sky-steady',
};

const FRAMING: Framing = { bottom: 300, centre: 200, minWidth: 300, maxWidth: 560, height: 300 };

/**
 * The drawing on a survivor's sheet: the colour of the state they're in, and
 * their heart running beside their name. What they're holding is drawn only
 * on a phone held sideways, where it has a column of its own (see .is-profile
 * in index.css).
 */
export function Portrait({ human, state }: { human: Human; state: HeartState }) {
  return (
    <>
      <Scene framing={FRAMING} className={SKY[state]}>
        <Sky fill="var(--art-sky)" />
        <Rays x={200} y={190} fill="var(--art-ray)" opacity={0.6} />
        <Halftone height={300} />
        <g
          className="portrait-weapon"
          transform="translate(92 62) scale(2.15)"
          color="var(--art-ink)"
        >
          <WeaponShape item={equippedWeapon(human)?.item ?? null} />
        </g>
      </Scene>
      <Heartbeat human={human} state={state} large />
    </>
  );
}
