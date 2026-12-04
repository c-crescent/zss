import { useState } from 'react';
import { EVENT_KINDS } from '@/content';
import { upcomingEvents } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { RaiderChip } from './RaiderChip';
import { TradePanel } from './TradePanel';

/**
 * What's happening at the base: a caravan to trade with (and when it
 * leaves), and, with a Watchtower, what's coming in the next few turns.
 * Shown on the Base card and in the base panel.
 */
export function BaseEvents() {
  const game = useGameStore((s) => s.game);
  const over = useGameOver();
  const [tradeOpen, setTradeOpen] = useState(false);
  const { caravan } = game;
  const coming = upcomingEvents(game);
  if (!caravan && coming.length === 0) return null;

  return (
    <div className="space-y-1 text-xs" data-testid="base-events">
      {caravan && (
        <div className="flex items-center gap-2 rounded bg-success/10 px-2 py-1 text-success">
          <span>
            {EVENT_KINDS.caravan.icon} A caravan is here for one deal · leaves in{' '}
            {duration(caravan.leavesAtTurn - game.turnsElapsed)}
          </span>
          <button
            type="button"
            disabled={over}
            onClick={() => setTradeOpen(true)}
            className="ml-auto rounded bg-success px-2 py-0.5 font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Trade
          </button>
        </div>
      )}
      {coming.length > 0 && (
        <ul aria-label="Coming soon" className="space-y-0.5">
          {coming.map((e) => (
            <li
              key={`${e.kind}-${e.turn}`}
              className={`rounded px-2 py-1 ${e.kind === 'caravan' ? 'bg-raised text-ink' : 'bg-blood/20 text-danger'}`}
            >
              {EVENT_KINDS[e.kind].icon} {EVENT_KINDS[e.kind].name} in{' '}
              {duration(e.turn - game.turnsElapsed)}
              {e.wave ? ` · wave ${e.wave.number} of ${e.wave.of}` : ''}{' '}
              <HordeTraitChips traits={e.traits} where="base" /> <RaiderChip type={e.raiders} />{' '}
              <span className="text-faint">(seen from the watchtower)</span>
            </li>
          ))}
        </ul>
      )}
      <TradePanel open={tradeOpen && caravan !== null} onOpenChange={setTradeOpen} />
    </div>
  );
}
