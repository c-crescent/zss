import { useState } from 'react';
import { FACILITY_EFFECTS, ITEMS } from '@/content';
import { canFuelGenerator, fuelAtBase, hasElectricity, turnsPerFuel } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';

const FUEL = ITEMS[FACILITY_EFFECTS.generator.fuelItem].name;

/**
 * Beside the built Generator in the base panel: fuel left, a button to feed
 * it one Gas Can (no taking it back), and an On/Off switch (off saves fuel).
 */
export function GeneratorControls() {
  const game = useGameStore((s) => s.game);
  const fuel = useGameStore((s) => s.fuelGenerator);
  const setOn = useGameStore((s) => s.setGeneratorOn);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const { on, fuelTurns } = game.base.generator;
  const blocked = canFuelGenerator(game);
  const running = hasElectricity(game);

  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-xs">
      <span
        className={`tabular-nums ${running ? 'text-success' : 'text-muted'}`}
        data-testid="generator-fuel"
      >
        {fuelTurns > 0 ? `${duration(fuelTurns)} of fuel` : 'No fuel'}
        {!on && ' · off'}
      </span>
      <button
        type="button"
        disabled={over || blocked !== null}
        title={
          blocked ??
          `Put in a ${FUEL} (${fuelAtBase(game)} at the base): +${duration(turnsPerFuel(game))} of power. It can't be taken back out.`
        }
        aria-label={`Fuel the Generator with a ${FUEL}`}
        onClick={() => setError(fuel(1))}
        className="rounded border border-accent/60 px-1 text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
      >
        + {FUEL}
      </button>
      <button
        type="button"
        disabled={over}
        aria-pressed={on}
        aria-label="Generator on"
        title={on ? 'Switch it off to stop using fuel.' : 'Switch it on to power the base.'}
        onClick={() => setError(setOn(!on))}
        className={`rounded border px-1 ${
          on ? 'border-success bg-success/15 text-success' : 'border-line text-muted'
        } disabled:cursor-not-allowed disabled:text-faint`}
      >
        {on ? 'On' : 'Off'}
      </button>
      {error && (
        <span role="alert" className="text-warn">
          {error}
        </span>
      )}
    </span>
  );
}
