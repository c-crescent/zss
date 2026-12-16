import { useState } from 'react';
import { FACILITY_EFFECTS, ITEMS } from '@/content';
import { canFuelGenerator, fuelAtBase, hasElectricity, turnsPerFuel } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { ButtonTip } from '../ButtonTip';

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
    <span className="flex w-full flex-wrap items-center gap-1.5">
      <span
        className={`mr-auto text-sm tabular-nums ${running ? 'text-success' : 'text-muted'}`}
        data-testid="generator-fuel"
      >
        {fuelTurns > 0 ? `${duration(fuelTurns)} of fuel` : 'No fuel'}
        {!on && ' · off'}
      </span>
      <ButtonTip
        content={
          blocked ??
          `Put in a ${FUEL} (${fuelAtBase(game)} at the base): +${duration(turnsPerFuel(game))} of power. It can't be taken back out.`
        }
        disabled={over || blocked !== null}
      >
        <button
          type="button"
          disabled={over || blocked !== null}
          aria-label={`Fuel the Generator with a ${FUEL}`}
          onClick={() => setError(fuel(1))}
          className="btn btn-sm btn-line"
        >
          + {FUEL}
        </button>
      </ButtonTip>
      <ButtonTip
        content={on ? 'Switch it off to stop using fuel.' : 'Switch it on to power the base.'}
        disabled={over}
      >
        <button
          type="button"
          disabled={over}
          aria-pressed={on}
          aria-label="Generator on"
          onClick={() => setError(setOn(!on))}
          className={`btn btn-sm ${on ? '' : 'btn-line'}`}
        >
          {on ? 'On' : 'Off'}
        </button>
      </ButtonTip>
      {error && (
        <span role="alert" className="w-full text-sm text-warn">
          {error}
        </span>
      )}
    </span>
  );
}
