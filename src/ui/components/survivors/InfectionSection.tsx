import * as Dialog from '@radix-ui/react-dialog';
import { useState, type ReactNode } from 'react';
import { ATTRIBUTES, INFECTION_RULES } from '@/content';
import {
  amputationPlan,
  canAmputate,
  canApplyMedicine,
  canPutDown,
  cleanApplies,
  fullName,
  putDownGrief,
  type Human,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { infectionSummary } from '../../infectionText';
import { Tip } from '../Tip';
import { InfectionBar } from './InfectionBar';
import { whole } from '../../format';

/**
 * The survivor panel's Infection section, shown only while they're infected:
 * where the bite is, the bar, and what can still be done: clean the wound
 * (an Antiseptic they carry), cut it out, or put them down. Antibiotics and
 * the Serum are used from the inventory like any medicine. Each button says
 * why it is disabled; the two that can't be undone ask first.
 */
export function InfectionSection({ human }: { human: Human }) {
  const game = useGameStore((s) => s.game);
  const takeMedicine = useGameStore((s) => s.takeMedicine);
  const over = useGameOver();
  const s = infectionSummary(human, game.turnsElapsed);
  if (!s) return null;
  const name = human.info.firstName;

  const antiseptic = human.inventory.findIndex((stack) => stack.item === 'antiseptic');
  const cleanBlock = !cleanApplies(game, human)
    ? 'Too late to clean: only a fresh bite in the Bitten stage, in its first couple of turns, can be.'
    : antiseptic < 0
      ? `${name} has no Antiseptic.`
      : canApplyMedicine(game, human.id, antiseptic);
  const cutBlock = canAmputate(game, human.id);
  const downBlock = canPutDown(game, human.id);
  const gameOver = over ? 'The game is over.' : null;
  // Disabled buttons give no hint on touch, so the reasons are also written out.
  const reasons = [
    ['Clean wound', gameOver ?? cleanBlock],
    ['Amputate', gameOver ?? cutBlock],
    ['Put down', gameOver ?? downBlock],
  ].filter((r): r is [string, string] => r[1] !== null);

  return (
    <section aria-label="Infection" data-testid="infection-section">
      <h4 className="mb-1.5 flex justify-between text-xs tracking-wide text-muted uppercase">
        Infection
        <span className="normal-case">{s.site}</span>
      </h4>
      <InfectionBar human={human} now={game.turnsElapsed} heading={false} />
      <div className="mt-2 flex flex-wrap gap-2">
        <ActionButton
          label="Clean wound"
          tone="accent"
          blocked={over ? 'The game is over.' : cleanBlock}
          help={`Use an Antiseptic on the bite: ${INFECTION_RULES.clean.base} + Medicine + Luck percent to stop it.`}
          onClick={() => takeMedicine(human.id, antiseptic)}
        />
        <AmputateButton human={human} blocked={over ? 'The game is over.' : cutBlock} />
        <PutDownButton human={human} blocked={over ? 'The game is over.' : downBlock} />
      </div>
      {reasons.length > 0 && !over && (
        <ul aria-label="Why some actions are unavailable" className="mt-1.5 space-y-0.5 text-xs">
          {reasons.map(([label, why]) => (
            <li key={label} className="text-muted">
              <span className="text-faint">{label}:</span> {why}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1.5 text-xs text-muted">
        Antibiotics and the Serum are used from the inventory below.
      </p>
    </section>
  );
}

const TONE = {
  accent: 'border-accent text-accent hover:bg-accent/15',
  danger: 'border-danger text-danger hover:bg-danger/15',
} as const;

/** A button that explains, in a tooltip, why it is disabled (or what it does). */
function ActionButton({
  label,
  tone,
  blocked,
  help,
  onClick,
}: {
  label: string;
  tone: keyof typeof TONE;
  blocked: string | null;
  help: string;
  onClick?: () => void;
}) {
  return (
    <Tip content={blocked ?? help}>
      <span tabIndex={blocked ? 0 : undefined} className="inline-block">
        <button
          type="button"
          disabled={blocked !== null}
          onClick={onClick}
          className={`rounded border px-2 py-0.5 text-xs disabled:border-line disabled:text-faint disabled:hover:bg-transparent ${TONE[tone]}`}
        >
          {label}
        </button>
      </span>
    </Tip>
  );
}

/** A confirmation dialog around an action that can't be undone. */
function Confirm({
  open,
  onOpenChange,
  title,
  confirmLabel,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirmLabel: string;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
        <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-6">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="mt-2 space-y-2 text-sm text-muted">{children}</div>
          </Dialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close className="px-3 py-1 text-sm text-muted hover:text-ink">
              Go back
            </Dialog.Close>
            <button
              type="button"
              autoFocus
              onClick={() => {
                onOpenChange(false);
                onConfirm();
              }}
              className="rounded bg-danger px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** "2 Strength" or "1 Strength and 1 Speed". */
function lossText(loses: Partial<Record<keyof typeof ATTRIBUTES, number>>): string {
  return Object.entries(loses)
    .map(([id, n]) => `${n} ${ATTRIBUTES[id as keyof typeof ATTRIBUTES].name}`)
    .join(' and ');
}

function AmputateButton({ human, blocked }: { human: Human; blocked: string | null }) {
  const [open, setOpen] = useState(false);
  const game = useGameStore((s) => s.game);
  const amputate = useGameStore((s) => s.amputate);
  const plan = amputationPlan(game, human.id);
  const name = human.info.firstName;

  return (
    <>
      <ActionButton
        label="Amputate"
        tone="danger"
        blocked={blocked}
        help="Cut out the bite. Uses Bandages, and costs health, trauma and a permanent loss."
        onClick={() => setOpen(true)}
      />
      {plan && (
        <Confirm
          open={open}
          onOpenChange={setOpen}
          title={`Cut out ${name}’s bite?`}
          confirmLabel="Cut it out"
          onConfirm={() => amputate(human.id)}
        >
          <p>
            It costs {plan.price.health} health, {plan.price.trauma} trauma and{' '}
            {lossText(plan.price.loses)} for good, and uses one Bandages.
          </p>
          {plan.kind === 'clinic' ? (
            <p>At the Clinic this is safe: it always works.</p>
          ) : (
            <p>
              Without a Clinic it is a gamble: {whole(plan.chance?.result ?? 0)}% to succeed (
              {plan.chance?.formula} = {plan.chance?.working}). On a miss {name} loses{' '}
              {plan.botchedHealth} health and gains 2 trauma, the infection stays, and only a Clinic
              can try again.
            </p>
          )}
        </Confirm>
      )}
    </>
  );
}

function PutDownButton({ human, blocked }: { human: Human; blocked: string | null }) {
  const [open, setOpen] = useState(false);
  const game = useGameStore((s) => s.game);
  const putDown = useGameStore((s) => s.putDown);
  const name = human.info.firstName;
  const grief = open ? putDownGrief(game, human.id) : [];

  return (
    <>
      <ActionButton
        label="Put down"
        tone="danger"
        blocked={blocked}
        help="End it quickly. They die; those close to them are shaken."
        onClick={() => setOpen(true)}
      />
      <Confirm
        open={open}
        onOpenChange={setOpen}
        title={`Put ${fullName(human)} down?`}
        confirmLabel="Put them down"
        onConfirm={() => putDown(human.id)}
      >
        <p>{name} dies now, and their belongings stay where they are. This can’t be undone.</p>
        {grief.length > 0 ? (
          <p>It will shake {grief.map((g) => `${g.name} (+${g.trauma} trauma)`).join(', ')}.</p>
        ) : (
          <p>Nobody else there was close to them.</p>
        )}
      </Confirm>
    </>
  );
}
