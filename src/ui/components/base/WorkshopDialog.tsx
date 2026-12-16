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
import { Icon } from '../../art/Icon';
import { WorkshopScene } from '../../art/scenes';
import { WeaponEmblem } from '../../art/WeaponEmblem';
import { duration } from '../../format';
import { tierTextClass } from '../../itemLabels';
import { PopupPanel } from '../PopupPanel';
import { busyTitle, busyWord } from '../survivors/busy';
import { CostList } from './CostList';
import { ButtonTip } from '../ButtonTip';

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
  const [groupName, setGroupName] = useState<string | null>(null);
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

  const all = groups(workshopLevel(game));
  // What's picked stays picked while looking through the other groups.
  const group = all.find((g) => g.name === groupName) ?? all[0];
  const close = (next: boolean) => {
    setOpen(next);
    if (!next) setError(null);
  };

  return (
    <>
      <button
        type="button"
        disabled={over}
        onClick={() => setOpen(true)}
        className="btn btn-sm btn-line"
      >
        Craft…
      </button>
      <PopupPanel
        open={open}
        onOpenChange={close}
        tall
        art={<WorkshopScene busy={item !== null} />}
        title="Workshop"
        subtitle="Make weapons and supplies"
        shout={
          item && recipe
            ? `${ITEMS[item].name}${recipe.makes > 1 ? ` ×${recipe.makes}` : ''}`
            : undefined
        }
        shoutTone="up"
        facts={(Object.keys(have) as ConstructionMaterial[]).map((m) => ({
          label: ITEMS[m].name,
          value: have[m],
        }))}
        lead={
          <>
            Materials come from the base and survivors there, and are used up when crafting starts
            (given back if it’s cancelled). Every {BASE_RULES.engineeringPerTurnSaved} Engineering
            the crafter has saves {duration(1)}.
          </>
        }
        footer={
          <>
            <p data-testid="craft-summary">
              {reason ??
                (item &&
                  recipe &&
                  crafter &&
                  `${ITEMS[item].name}${recipe.makes > 1 ? ` ×${recipe.makes}` : ''}: ready in ${duration(
                    craftTime(item, crafter, workshopLevel(game)).result,
                  )}.`)}
            </p>
            {error && (
              <span role="alert" className="text-warn">
                {error}
              </span>
            )}
            <label className="flex items-center gap-2 text-muted">
              <span className="max-sm:sr-only">Crafter</span>
              <select
                aria-label="Crafter"
                value={crafterId}
                disabled={over}
                onChange={(e) => setCrafterId(e.target.value)}
                className="field max-w-52"
              >
                <option value="">Pick a crafter…</option>
                {crafters.map(({ human: h, free, resting }) => (
                  <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                    {fullName(h)}
                    {busyWord({ free, resting })}
                  </option>
                ))}
              </select>
            </label>
            <ButtonTip content={reason} disabled={reason !== null}>
              <button
                type="button"
                disabled={reason !== null}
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
                className="btn"
              >
                Craft
              </button>
            </ButtonTip>
          </>
        }
      >
        <div role="group" aria-label="What to make" className="flex flex-wrap gap-1.5">
          {all.map((g) => (
            <button
              key={g.name}
              type="button"
              className="chip"
              aria-pressed={g === group}
              onClick={() => setGroupName(g.name)}
            >
              {g.name}
            </button>
          ))}
        </div>
        {group && (
          <section aria-label={group.name} className="mt-2">
            {group.name !== 'Supplies' && (
              <div className="section-head">
                <h3>Each costs</h3>
                <CostList cost={group.recipe.cost} have={have} label={`${group.name} cost`} />
                <span>{duration(group.recipe.turns)}</span>
              </div>
            )}
            <ul className="grid gap-2 min-[1100px]:grid-cols-2" aria-label={`${group.name} items`}>
              {group.items.map((id) => {
                const r = recipeFor(id, workshopLevel(game));
                if (!r) return null;
                const picked = id === item;
                const weapon = itemDef(id).category === 'weapon';
                return (
                  <li key={id} className="grid">
                    <button
                      type="button"
                      aria-pressed={picked}
                      onClick={() => {
                        setItem(id);
                        setError(null);
                      }}
                      className={`flex items-center gap-3 border-3 px-2.5 py-2 text-left ${
                        picked
                          ? 'border-accent bg-raised'
                          : 'border-hair bg-panel hover:border-line'
                      }`}
                    >
                      {weapon ? (
                        <WeaponEmblem item={id} className="h-11 w-11 shrink-0" />
                      ) : (
                        <Icon name="box" className="m-1.5 h-8 w-8 shrink-0" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-lg leading-tight font-extrabold ${tierTextClass(id) ?? 'text-ink'}`}
                        >
                          {ITEMS[id].name}
                        </span>
                        <span className="block text-sm text-muted">{itemLine(id, r)}</span>
                        {!weapon && (
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
                            <CostList cost={r.cost} have={have} label={`${ITEMS[id].name} cost`} />
                            <span className="text-muted">{duration(r.turns)}</span>
                          </span>
                        )}
                      </span>
                      <span className="text-sm text-muted tabular-nums">${ITEMS[id].value}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </PopupPanel>
    </>
  );
}
