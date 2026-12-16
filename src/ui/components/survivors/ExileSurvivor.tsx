import { useState } from 'react';
import { canExileHuman, exileGrief, fullName, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { AskDialog } from '../AskDialog';
import { Tip } from '../Tip';

/**
 * The survivor panel's Exile button: sends them away for good, after a
 * confirm prompt naming who will grieve and by how much. Disabled for the
 * last survivor and once the run is over, with the reason in a tooltip.
 */
export function ExileSurvivor({ human }: { human: Human }) {
  const [open, setOpen] = useState(false);
  const game = useGameStore((s) => s.game);
  const exileHuman = useGameStore((s) => s.exileHuman);
  const closeSurvivor = useGameStore((s) => s.closeSurvivor);
  const blocked = canExileHuman(game, human.id);
  const name = human.info.firstName;
  const grief = open ? exileGrief(game, human.id) : [];

  return (
    <>
      <Tip content={blocked ?? 'Send them away for good. Those close to them grieve.'}>
        <span tabIndex={0} className="inline-block">
          <button
            type="button"
            disabled={blocked !== null}
            onClick={() => setOpen(true)}
            className="btn btn-redline"
          >
            Exile
          </button>
        </span>
      </Tip>
      <AskDialog
        open={open}
        onOpenChange={setOpen}
        danger
        title={`Exile ${fullName(human)}?`}
        description={
          <div className="space-y-2">
            <p>
              {name} leaves the group for good, and their belongings stay where they are. This can’t
              be undone.
            </p>
            {grief.length > 0 ? (
              <p>It will shake {grief.map((g) => `${g.name} (${feltText(g)})`).join(', ')}.</p>
            ) : (
              <p>Nobody else was close to them.</p>
            )}
          </div>
        }
        actions={
          <>
            <button type="button" className="btn btn-line" onClick={() => setOpen(false)}>
              Keep them
            </button>
            <button
              type="button"
              autoFocus
              className="btn btn-red"
              onClick={() => {
                setOpen(false);
                exileHuman(human.id);
                closeSurvivor();
              }}
            >
              Exile them
            </button>
          </>
        }
      />
    </>
  );
}

/** "+2 trauma, +1 stress", leaving out whatever isn't felt. */
function feltText(g: { trauma: number; stress: number }): string {
  return [g.trauma > 0 ? `+${g.trauma} trauma` : '', g.stress > 0 ? `+${g.stress} stress` : '']
    .filter(Boolean)
    .join(', ');
}
