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
import { AskDialog } from '../AskDialog';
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
    <section
      aria-label="Infection"
      data-testid="infection-section"
      className="mb-5 border-3 border-infection p-3"
    >
      <h3 className="mb-1.5 flex items-baseline justify-between gap-3 text-xl">
        Infection
        <span className="font-sans text-sm font-semibold text-muted">{s.site}</span>
      </h3>
      <InfectionBar human={human} now={game.turnsElapsed} heading={false} />
      <div className="mt-3 flex flex-wrap gap-2">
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
        <ul aria-label="Why some actions are unavailable" className="mt-2 space-y-1 text-sm">
          {reasons.map(([label, why]) => (
            <li key={label} className="text-muted">
              <span className="font-extrabold text-ink">{label}:</span> {why}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-muted">
        Antibiotics and the Serum are used from what they carry.
      </p>
    </section>
  );
}

const TONE = { accent: '', danger: 'btn-redline' } as const;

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
          className={`btn ${TONE[tone]}`}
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
    <AskDialog
      open={open}
      onOpenChange={onOpenChange}
      danger
      title={title}
      description={<div className="space-y-2">{children}</div>}
      actions={
        <>
          <button type="button" className="btn btn-line" onClick={() => onOpenChange(false)}>
            Go back
          </button>
          <button
            type="button"
            autoFocus
            className="btn btn-red"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    />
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
