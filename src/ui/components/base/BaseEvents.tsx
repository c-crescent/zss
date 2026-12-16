import { useState } from 'react';
import { EVENT_KINDS } from '@/content';
import { upcomingEvents } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { duration } from '../../format';
import { EVENT_ICON } from '../../labels';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { RaiderChip } from './RaiderChip';
import { TradePanel } from './TradePanel';

/**
 * What's happening at the base: a caravan to trade with (and when it
 * leaves), and, with a Watchtower, what's coming in the next few turns.
 * Shown at the top of the base's sheet.
 */
export function BaseEvents() {
  const game = useGameStore((s) => s.game);
  const over = useGameOver();
  const [tradeOpen, setTradeOpen] = useState(false);
  const { caravan } = game;
  const coming = upcomingEvents(game);
  if (!caravan && coming.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="base-events">
      {coming.length > 0 && (
        <ul aria-label="Coming soon" className="space-y-2">
          {coming.map((e) => {
            const hostile = e.kind !== 'caravan';
            return (
              <li
                key={`${e.kind}-${e.turn}`}
                className={`flex items-center gap-3 border-3 px-3 py-2 ${hostile ? 'border-blood bg-blood-dim' : 'border-home bg-panel'}`}
              >
                <span className={hostile ? 'text-danger' : 'text-warn'}>
                  <Icon name={EVENT_ICON[e.kind]} className="h-7 w-7" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl leading-tight">
                    {EVENT_KINDS[e.kind].name} in {duration(e.turn - game.turnsElapsed)}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    {e.wave ? `Wave ${e.wave.number} of ${e.wave.of}` : ''}{' '}
                    <HordeTraitChips traits={e.traits} where="base" />{' '}
                    <RaiderChip type={e.raiders} />{' '}
                    <span className="text-muted">(seen from the watchtower)</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {caravan && (
        <div className="flex flex-wrap items-center gap-3 border-3 border-home bg-panel px-3 py-2">
          <span className="text-warn">
            <Icon name="car" className="h-7 w-7" />
          </span>
          <p className="min-w-40 flex-1">
            <span className="block font-display text-xl leading-tight">
              A caravan is here for one deal
            </span>
            <span className="text-sm">
              Leaves in {duration(caravan.leavesAtTurn - game.turnsElapsed)}
            </span>
          </p>
          <button type="button" disabled={over} onClick={() => setTradeOpen(true)} className="btn">
            Trade
          </button>
        </div>
      )}
      <TradePanel open={tradeOpen && caravan !== null} onOpenChange={setTradeOpen} />
    </div>
  );
}
