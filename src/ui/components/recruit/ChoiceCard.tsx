import type { CSSProperties, ReactNode } from 'react';
import type { ItemId } from '@/content';
import { Halftone, Scene, Sky, type Framing } from '../../art/Scene';
import { WeaponShape } from '../../art/WeaponEmblem';

/** One sky for each card in a row, so the three don't blur together. */
const SKY = ['var(--art-choice-1)', 'var(--art-choice-2)', 'var(--art-choice-3)'] as const;

const FRAMING: Framing = {
  bottom: 112,
  centre: 190,
  minWidth: 260,
  maxWidth: 460,
  height: 112,
};

/**
 * One of the choices that start a run (a survivor, or a package): a picture
 * with the name on it, what they bring, and the button that picks them along
 * its foot.
 */
export function ChoiceCard({
  index,
  name,
  detail,
  weapon,
  picture,
  action,
  onPick,
  children,
}: {
  /** Its place in the row, for its colour. */
  index: number;
  name: string;
  detail?: ReactNode;
  /** The weapon to draw (null: a fist); ignored with `picture`. */
  weapon: ItemId | null;
  picture?: ReactNode;
  action: string;
  onPick: () => void;
  children: ReactNode;
}) {
  const sky = SKY[index % SKY.length] ?? SKY[0];
  return (
    <li aria-label={name} className="flex flex-col border-3 border-accent bg-panel">
      <div
        className="relative h-24 shrink-0 overflow-hidden"
        style={{ '--room-sky': sky } as CSSProperties}
      >
        {picture ?? (
          <Scene framing={FRAMING}>
            <Sky fill={sky} />
            <Halftone height={112} />
            <g transform="translate(206 -4) scale(1.14)" className="text-(--art-ink)">
              <WeaponShape item={weapon} />
            </g>
          </Scene>
        )}
        <div className="absolute top-0 left-0 max-w-[calc(100%-1rem)] px-3 pt-1 pb-1.5 caption">
          <h3 className="text-xl">{name}</h3>
          {detail && <p className="text-sm leading-tight font-bold">{detail}</p>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        {children}
        <button type="button" onClick={onPick} className="mt-auto btn w-full">
          {action}
        </button>
      </div>
    </li>
  );
}
