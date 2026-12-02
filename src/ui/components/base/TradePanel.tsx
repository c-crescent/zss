import * as Dialog from '@radix-ui/react-dialog';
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
import { duration } from '../../format';
import { formatDollars, stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { PopupPanel } from '../PopupPanel';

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

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Trade with the caravan"
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>
            They take goods worth at least what they ask. Leaving in{' '}
            {duration(caravan.leavesAtTurn - game.turnsElapsed)}.
          </span>
          <span className="basis-full text-warn" data-testid="one-deal">
            One deal only: the caravan leaves as soon as you trade, so put everything you want into
            this offer.
          </span>
          {discount && (
            <span data-testid="barter">
              {fullName(discount.barterer)} haggles (Barter {discount.skill}):{' '}
              <span className="text-success">{discount.percent}% off</span> their asking price.
            </span>
          )}
        </span>
      }
      footer={
        <>
          <span className="mr-auto text-sm tabular-nums" data-testid="trade-totals">
            You get <span className="text-ink">{formatDollars(totals.listed)}</span>
            {totals.buy < totals.listed && (
              <>
                {' '}
                for <span className="text-ink">{formatDollars(totals.buy)}</span>
              </>
            )}{' '}
            · you give{' '}
            <span className={totals.pay >= totals.buy ? 'text-success' : 'text-warn'}>
              {formatDollars(totals.pay)}
            </span>
          </span>
          {/* One deal per caravan: confirm before it goes through. */}
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <button
                type="button"
                disabled={blocked !== null}
                title={blocked ?? undefined}
                className="rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Trade…
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
              <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-5">
                <Dialog.Title className="text-lg font-semibold">Make this deal?</Dialog.Title>
                <Dialog.Description className="mt-2 text-sm text-muted">
                  You give {formatDollars(totals.pay)} of goods for {formatDollars(totals.listed)}{' '}
                  of theirs.{' '}
                  <span className="text-warn">
                    The caravan leaves straight after: this is your only trade with it.
                  </span>
                </Dialog.Description>
                <div className="mt-5 flex justify-end gap-3">
                  <Dialog.Close asChild>
                    <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                      Keep choosing
                    </button>
                  </Dialog.Close>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      onClick={() => {
                        if (tradeWithCaravan(offer) === null) {
                          setBuy({});
                          setPay({});
                          onOpenChange(false); // the caravan has gone
                        }
                      }}
                      className="rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
                    >
                      Trade, and they leave
                    </button>
                  </Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        <section aria-label="Caravan goods">
          <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">For sale</h3>
          {caravan.stock.length === 0 ? (
            <p className="text-sm text-faint">Sold out.</p>
          ) : (
            <ul className="space-y-1" aria-label="Caravan goods list">
              {sortInventory(caravan.stock).map(({ stack, index }) => (
                <ItemRow
                  key={stackKey(stack, index)}
                  stack={stack}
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
        </section>

        <section aria-label="Your goods">
          <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Pay with</h3>
          <div data-scroll className="max-h-[60dvh] space-y-3 overflow-y-auto pr-1">
            {sources.map((src) => (
              <div key={src.id}>
                <h4 className="text-xs text-muted">{src.name}</h4>
                {src.items.length === 0 ? (
                  <p className="text-xs text-faint">Nothing.</p>
                ) : (
                  <ul className="space-y-1" aria-label={`Pay from ${src.name}`}>
                    {sortInventory(src.items).map(({ stack, index }) => {
                      const key = `${src.id}:${index}`;
                      return (
                        <ItemRow
                          key={stackKey(stack, index)}
                          stack={stack}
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
          </div>
        </section>
      </div>
    </PopupPanel>
  );
}

/** How many of a stack to trade (0 to all of it), with its value each. */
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
  return (
    <span className="flex items-baseline gap-1 text-xs">
      <span className="text-faint tabular-nums">{formatDollars(ITEMS[stack.item].value)}</span>
      <input
        type="number"
        min={0}
        max={stack.quantity}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          onChange(Number.isFinite(n) ? Math.min(stack.quantity, Math.max(0, n)) : 0);
        }}
        className="w-12 rounded border border-line bg-raised px-1 text-right text-ink tabular-nums focus:border-accent focus:outline-none"
      />
    </span>
  );
}
