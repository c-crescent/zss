import { useState } from 'react';
import { ITEMS } from '@/content';
import {
  barterDiscount,
  canTrade,
  fullName,
  humansAtBase,
  tradeTotals,
  type InventoryStack,
  type TradeOffer,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { CaravanScene } from '../../art/scenes';
import { duration } from '../../format';
import { formatDollars, stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { AskDialog } from '../AskDialog';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { ButtonTip } from '../ButtonTip';

interface TradePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Trading with the caravan at the base: pick what to buy from its goods and
 * what to pay with (the base's storage and survivors at the base), then
 * trade once what you give is worth at least what you get. A caravan makes
 * one deal per visit, so the panel says so up front and asks to confirm.
 */
export function TradePanel({ open, onOpenChange }: TradePanelProps) {
  const game = useGameStore((s) => s.game);
  const tradeWithCaravan = useGameStore((s) => s.tradeWithCaravan);
  const [buy, setBuy] = useState<Record<number, number>>({});
  const [pay, setPay] = useState<Record<string, number>>({});
  const [asking, setAsking] = useState(false);
  const caravan = game.caravan;
  if (!caravan) return null;

  const offer: TradeOffer = {
    buy: Object.entries(buy).map(([index, quantity]) => ({ index: Number(index), quantity })),
    pay: Object.entries(pay).map(([key, quantity]) => {
      const [from = 'base', index = '0'] = key.split(':');
      return { from, index: Number(index), quantity };
    }),
  };
  const totals = tradeTotals(game, offer);
  const discount = barterDiscount(game);
  const blocked = canTrade(game, offer);
  const sources: { id: string; name: string; items: InventoryStack[] }[] = [
    { id: 'base', name: 'Base storage', items: game.baseInventory },
    ...humansAtBase(game).map((h) => ({ id: h.id, name: fullName(h), items: h.inventory })),
  ];

  const enough = totals.pay >= totals.buy;
  const barterPercent = totals.buy > 0 ? Math.min(100, (totals.pay / totals.buy) * 100) : 0;

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      tall
      art={<CaravanScene />}
      title="Trade with the caravan"
      subtitle={`Leaving in ${duration(caravan.leavesAtTurn - game.turnsElapsed)}`}
      shout={<span data-testid="one-deal">One deal only: they leave as soon as you trade</span>}
      facts={[
        {
          label: 'You get',
          value:
            totals.buy < totals.listed
              ? `${formatDollars(totals.listed)} for ${formatDollars(totals.buy)}`
              : formatDollars(totals.listed),
        },
        {
          label: 'You give',
          value: (
            <span className={enough ? 'text-success' : 'text-warn'}>
              {formatDollars(totals.pay)}
            </span>
          ),
        },
      ]}
      lead={
        discount ? (
          <span data-testid="barter">
            {fullName(discount.barterer)} haggles (Barter {discount.skill}):{' '}
            <span className="text-success">{discount.percent}% off</span> their asking price.
          </span>
        ) : (
          'They take goods worth at least what they ask.'
        )
      }
      tabs={[
        { id: 'buy', label: 'For sale' },
        { id: 'pay', label: 'Pay with' },
      ]}
      footer={
        <>
          <div className="mr-auto min-w-44 flex-1" data-testid="trade-totals">
            <p className="text-sm tabular-nums">
              You get <span className="font-extrabold">{formatDollars(totals.listed)}</span>
              {totals.buy < totals.listed && (
                <>
                  {' '}
                  for <span className="font-extrabold">{formatDollars(totals.buy)}</span>
                </>
              )}{' '}
              · you give{' '}
              <span className={`font-extrabold ${enough ? 'text-success' : 'text-warn'}`}>
                {formatDollars(totals.pay)}
              </span>
            </p>
            <div aria-hidden className="meter mt-1">
              <span
                className={enough ? 'bg-success' : 'bg-warn'}
                style={{ width: `${barterPercent}%` }}
              />
            </div>
          </div>
          <ButtonTip content={blocked} disabled={blocked !== null}>
            <button
              type="button"
              disabled={blocked !== null}
              onClick={() => setAsking(true)}
              className="btn"
            >
              Trade…
            </button>
          </ButtonTip>
          {/* One deal per caravan: confirm before it goes through. */}
          <AskDialog
            open={asking}
            onOpenChange={setAsking}
            title="Make this deal?"
            description={
              <>
                You give {formatDollars(totals.pay)} of goods for {formatDollars(totals.listed)} of
                theirs.{' '}
                <span className="text-warn">
                  The caravan leaves straight after: this is your only trade with it.
                </span>
              </>
            }
            actions={
              <>
                <button type="button" className="btn btn-line" onClick={() => setAsking(false)}>
                  Keep choosing
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setAsking(false);
                    if (tradeWithCaravan(offer) === null) {
                      setBuy({});
                      setPay({});
                      onOpenChange(false); // the caravan has gone
                    }
                  }}
                >
                  Trade, and they leave
                </button>
              </>
            }
          />
        </>
      }
    >
      {(shows) => (
        <div className="grid gap-x-8 gap-y-5 min-[1000px]:grid-cols-2">
          {shows('buy') && (
            <SheetSection title="For sale" label="Caravan goods">
              {caravan.stock.length === 0 ? (
                <p className="py-2 text-muted">Sold out.</p>
              ) : (
                <ul className="rows" aria-label="Caravan goods list">
                  {sortInventory(caravan.stock).map(({ stack, index }) => (
                    <ItemRow
                      key={stackKey(stack, index)}
                      stack={stack}
                      priced
                      action={
                        <AmountBox
                          stack={stack}
                          value={buy[index] ?? 0}
                          label={`Buy ${ITEMS[stack.item].name}`}
                          onChange={(n) => setBuy((b) => ({ ...b, [index]: n }))}
                        />
                      }
                    />
                  ))}
                </ul>
              )}
            </SheetSection>
          )}
          {shows('pay') && (
            <section aria-label="Your goods" className="min-w-0">
              {sources.map((src) => (
                <div key={src.id} className="mt-5 first:mt-0">
                  <div className="section-head">
                    <h3>{src.name}</h3>
                  </div>
                  {src.items.length === 0 ? (
                    <p className="py-2 text-muted">Nothing.</p>
                  ) : (
                    <ul className="rows" aria-label={`Pay from ${src.name}`}>
                      {sortInventory(src.items).map(({ stack, index }) => {
                        const key = `${src.id}:${index}`;
                        return (
                          <ItemRow
                            key={stackKey(stack, index)}
                            stack={stack}
                            priced
                            action={
                              <AmountBox
                                stack={stack}
                                value={pay[key] ?? 0}
                                label={`Pay with ${ITEMS[stack.item].name} from ${src.name}`}
                                onChange={(n) => setPay((p) => ({ ...p, [key]: n }))}
                              />
                            }
                          />
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </PopupPanel>
  );
}

/** How many of a stack to trade (0 to all of it): type it, or step with − and +. */
function AmountBox({
  stack,
  value,
  label,
  onChange,
}: {
  stack: InventoryStack;
  value: number;
  label: string;
  onChange: (n: number) => void;
}) {
  const set = (n: number) =>
    onChange(Number.isFinite(n) ? Math.min(stack.quantity, Math.max(0, n)) : 0);
  return (
    <span className="flex shrink-0 items-center">
      <button
        type="button"
        aria-label={`${label}: one fewer`}
        disabled={value <= 0}
        onClick={() => set(value - 1)}
        className="btn btn-sm btn-icon text-xl btn-line"
      >
        −
      </button>
      <input
        type="number"
        min={0}
        max={stack.quantity}
        value={value}
        aria-label={label}
        onChange={(e) => set(Math.floor(Number(e.target.value)))}
        className={`no-spin h-9.5 w-11 bg-transparent text-center text-base font-extrabold tabular-nums ${value > 0 ? 'text-warn' : 'text-ink'}`}
      />
      <button
        type="button"
        aria-label={`${label}: one more`}
        disabled={value >= stack.quantity}
        onClick={() => set(value + 1)}
        className="btn btn-sm btn-icon text-xl btn-line"
      >
        +
      </button>
    </span>
  );
}
