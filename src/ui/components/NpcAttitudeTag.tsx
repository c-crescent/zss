import { NPC_ATTITUDES, type NpcAttitudeId } from '@/content';
import { Tip } from './Tip';

// Full class names so Tailwind can find them.
const ATTITUDE_TONE: Record<NpcAttitudeId, string> = {
  hostile: 'text-danger',
  neutral: 'text-muted',
  friendly: 'text-success',
};

/** An NPC's attitude, coloured, with a tooltip saying what to expect from them. */
export function NpcAttitudeTag({
  attitude,
  parens = false,
}: {
  attitude: NpcAttitudeId;
  /** Show as "(Hostile)". */
  parens?: boolean;
}) {
  const { name, hint } = NPC_ATTITUDES[attitude];
  return (
    <Tip content={hint}>
      <span
        tabIndex={0}
        className={`cursor-help underline decoration-dotted ${ATTITUDE_TONE[attitude]}`}
      >
        {parens ? `(${name})` : name}
      </span>
    </Tip>
  );
}
