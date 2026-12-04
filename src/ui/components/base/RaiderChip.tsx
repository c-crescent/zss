import { RAIDER_TYPES, type RaiderTypeId } from '@/content';
import { Tip } from '../Tip';

/** Who is behind a raid (RAIDER_TYPES): a small chip with what they do on hover. Nothing for an older or non-raid event. */
export function RaiderChip({ type }: { type: RaiderTypeId | undefined }) {
  if (!type) return null;
  const def = RAIDER_TYPES[type];
  return (
    <Tip
      content={
        <p>
          <span className="font-medium">{def.name}.</span> {def.description}
        </p>
      }
    >
      <span
        tabIndex={0}
        className="cursor-help rounded border border-danger/50 bg-danger/10 px-1 text-xs text-danger"
      >
        {def.emoji} {def.name}
      </span>
    </Tip>
  );
}
