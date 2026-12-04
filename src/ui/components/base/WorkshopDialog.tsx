import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import {
  BASE_RULES,
  ITEMS,
  WEAPON_TYPES,
  itemDef,
  type ConstructionMaterial,
  type ItemId,
} from '@/content';
import {
  canStartCrafting,
  craftableItems,
  craftTime,
  fullName,
  GAME_OVER_REASON,
  humansAtBase,
  materialsAtBase,
  recipeFor,
  workshopLevel,
  sortForJob,
  takeOffJobs,
  type Recipe,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { tierTextClass } from '../../itemLabels';
import { busyTitle } from '../survivors/BusyMark';

const SELECT =
  'rounded border border-line bg-raised px-1.5 py-0.5 text-xs text-ink disabled:cursor-not-allowed disabled:text-faint';

/** Craftable items grouped as the dialog lists them: weapon tiers, then supplies. */
function groups(level: number): { name: string; recipe: Recipe; items: ItemId[] }[] {
  const out: { name: string; recipe: Recipe; items: ItemId[] }[] = [];
  for (const item of craftableItems()) {
    const recipe = recipeFor(item, level);
    if (!recipe) continue;
    const group = out.find((g) => g.name === recipe.group);
    if (group) group.items.push(item);
    else out.push({ name: recipe.group, recipe, items: [item] });
  }
  return out;
}

/** "Melee · 15 dmg · 100 durability", or "Makes 2". */
function itemLine(item: ItemId, recipe: Recipe): string {
  const def = itemDef(item);
  if (def.category === 'weapon') {
    return `${WEAPON_TYPES[def.weaponType].name} · ${def.damage} dmg · ${def.durability} durability`;
  }
  return `Makes ${recipe.makes}`;
}

/**
 * "Craft…" button and the Workshop's crafting panel: pick a crafter and
 * what to make (weapons by tier, or supplies), see what it costs and how
 * long it takes, then Craft.
 */
export function WorkshopDialog() {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const start = useGameStore((s) => s.startCrafting);
  const over = useGameOver();
  const [open, setOpen] = useState(false);
  const [crafterId, setCrafterId] = useState('');
  const [item, setItem] = useState<ItemId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const have = materialsAtBase(game);

  const crafters = sortForJob(game, orders, humansAtBase(game), 'engineering', rests);
  const crafter = crafters.find((c) => c.human.id === crafterId)?.human ?? null;
  const recipe = item ? recipeFor(item, workshopLevel(game)) : null;
  const reason = over
    ? GAME_OVER_REASON
    : !item
      ? 'Pick something to craft.'
      : !crafter
        ? 'Pick a crafter.'
        : // Someone busy can still be picked: starting takes them off their other job.
          canStartCrafting(takeOffJobs(game, crafter.id), crafter.id, item);

  const costList = (cost: Recipe['cost'], label: string) => (
    <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs" aria-label={label}>
      {(Object.entries(cost) as [ConstructionMaterial, number][]).map(([m, n]) => (
        <li key={m} className={`tabular-nums ${have[m] >= n ? 'text-ink' : 'text-danger'}`}>
          {ITEMS[m].name} {n}
        </li>
      ))}
    </ul>
  );

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          disabled={over}
          className="rounded border border-accent px-2 py-0.5 text-xs text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          Craft…
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
        <Dialog.Content className="fixed inset-2 z-50 m-auto flex h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-3xl flex-col rounded-lg border border-line bg-panel p-3 shadow-xl sm:p-5">
          <Dialog.Title className="text-lg font-semibold">Workshop</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            Craft a weapon or a batch of supplies. Materials come from the base inventory and
            survivors at the base, and are used up when crafting starts (given back if it’s
            cancelled). Every {BASE_RULES.engineeringPerTurnSaved} Engineering the crafter has saves{' '}
            {duration(1)}. What’s made goes into base storage.
          </Dialog.Description>

          <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Materials at base">
            {(Object.keys(have) as ConstructionMaterial[]).map((m) => (
              <li key={m} className="rounded bg-raised px-2 py-0.5">
                {ITEMS[m].name} <span className="font-semibold tabular-nums">{have[m]}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {groups(workshopLevel(game)).map((group) => (
              <section
                key={group.name}
                aria-label={group.name}
                className="rounded border border-line bg-raised/40 p-2"
              >
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="text-sm font-medium">{group.name}</h3>
                  {group.name !== 'Supplies' && (
                    <span className="flex flex-wrap items-baseline gap-x-3 text-xs text-muted">
                      {costList(group.recipe.cost, `${group.name} cost`)}
                      <span>{duration(group.recipe.turns)}</span>
                    </span>
                  )}
                </div>
                <ul className="grid gap-1 sm:grid-cols-2" aria-label={`${group.name} items`}>
                  {group.items.map((id) => {
                    const r = recipeFor(id, workshopLevel(game));
                    if (!r) return null;
                    const picked = id === item;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          aria-pressed={picked}
                          onClick={() => {
                            setItem(id);
                            setError(null);
                          }}
                          className={`flex w-full flex-col items-start rounded border px-2 py-1 text-left text-xs ${
                            picked
                              ? 'border-accent bg-accent/15'
                              : 'border-line hover:border-accent/60'
                          }`}
                        >
                          <span className="flex w-full justify-between gap-2">
                            <span className={`font-medium ${tierTextClass(id) ?? 'text-ink'}`}>
                              {ITEMS[id].name}
                            </span>
                            <span className="text-faint tabular-nums">${ITEMS[id].value}</span>
                          </span>
                          <span className="text-muted">{itemLine(id, r)}</span>
                          {group.name === 'Supplies' && (
                            <span className="mt-0.5 flex flex-wrap gap-x-3">
                              {costList(r.cost, `${ITEMS[id].name} cost`)}
                              <span className="text-muted">{duration(r.turns)}</span>
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line pt-3">
            <span className="mr-auto text-xs text-muted" data-testid="craft-summary">
              {reason ??
                (item &&
                  recipe &&
                  crafter &&
                  `${ITEMS[item].name}${recipe.makes > 1 ? ` ×${recipe.makes}` : ''}: ready in ${duration(
                    craftTime(item, crafter, workshopLevel(game)).result,
                  )}.`)}
            </span>
            {error && (
              <span role="alert" className="text-xs text-warn">
                {error}
              </span>
            )}
            <label className="flex items-center gap-1 text-xs text-muted">
              Crafter
              <select
                aria-label="Crafter"
                value={crafterId}
                disabled={over}
                onChange={(e) => setCrafterId(e.target.value)}
                className={SELECT}
              >
                <option value="">Pick a crafter…</option>
                {crafters.map(({ human: h, free, resting }) => (
                  <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                    {fullName(h)}
                    {free ? '' : ' *'}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={reason !== null}
              title={reason ?? undefined}
              onClick={() => {
                if (!crafter || !item) return;
                const refused = start(crafter.id, item);
                setError(refused);
                if (!refused) {
                  setItem(null);
                  setCrafterId('');
                  setOpen(false);
                }
              }}
              className="rounded bg-accent px-3 py-1 text-xs font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Craft
            </button>
            <Dialog.Close asChild>
              <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                Close
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
