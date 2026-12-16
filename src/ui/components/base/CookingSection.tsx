import { useState } from 'react';
import { COOKING_RULES, FACILITIES, ITEMS, type ItemId } from '@/content';
import {
  canStartCooking,
  countItem,
  fullName,
  GAME_OVER_REASON,
  hasKitchen,
  humansAtBase,
  isIngredient,
  mealChances,
  rollsForExtraMeal,
  sortForJob,
  takeOffJobs,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { busyTitle, busyWord } from '../survivors/busy';
import { SurvivorName } from '../survivors/SurvivorName';
import { ButtonTip } from '../ButtonTip';

/** What a meal will make: a Simple Meal, and the chances of an extra one (only with 2 ingredients). */
function mealOutcome(chances: { excellent: number; fine: number }, ingredientCount: number) {
  return rollsForExtraMeal(ingredientCount)
    ? `A Simple Meal, plus a Fine Meal (${chances.fine}%) or an Excellent Meal (${chances.excellent}%).`
    : `Just a Simple Meal. Use ${COOKING_RULES.ingredientsForExtraMeal} ingredients for a chance at a Fine or Excellent Meal.`;
}

/**
 * In the base panel: cooking, once the Kitchen is built. Pick a cook (one
 * at a time) and 1–2 food ingredients from base storage; at the end of the
 * turn they become a Simple Meal, and with 2 ingredients maybe a Fine or
 * Excellent one too.
 */
export function CookingSection() {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const start = useGameStore((s) => s.startCooking);
  const cancel = useGameStore((s) => s.cancelCooking);
  const over = useGameOver();
  const [cookId, setCookId] = useState('');
  const [first, setFirst] = useState<ItemId | ''>('');
  const [second, setSecond] = useState<ItemId | ''>('');
  const [error, setError] = useState<string | null>(null);

  const kitchen = hasKitchen(game);
  const job = game.base.cooking;
  const heading = (
    <h3 className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-muted">
      <span className="flex items-center gap-2 text-xl text-ink">
        <Icon name="food" />
        Cooking
      </span>
      <span className="font-sans text-sm font-semibold">
        1–{COOKING_RULES.maxIngredients} ingredients a meal
      </span>
    </h3>
  );

  if (!kitchen) {
    return (
      <section aria-label="Cooking" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <p className="text-muted">
          Build a {FACILITIES[COOKING_RULES.facility].name} to cook meals.
        </p>
      </section>
    );
  }

  if (job) {
    const cook = game.humans.find((h) => h.id === job.cookId);
    const chances = cook ? mealChances(cook, job.ingredients.length) : null;
    return (
      <section aria-label="Cooking" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          {cook && <SurvivorName human={cook} />}
          <span className="text-muted">
            is cooking {job.ingredients.map((i) => ITEMS[i].name).join(' + ')}
          </span>
          <button
            type="button"
            disabled={over}
            onClick={cancel}
            className="ml-auto btn btn-sm btn-line"
          >
            Cancel
          </button>
        </div>
        {chances && (
          <p className="mt-1.5 text-sm text-muted" data-testid="meal-chances">
            Ready at the end of the turn. {mealOutcome(chances, job.ingredients.length)}
          </p>
        )}
      </section>
    );
  }

  const cooks = sortForJob(game, orders, humansAtBase(game), 'cooking', rests);
  const options = [
    ...new Set(game.baseInventory.map((s) => s.item).filter((i) => isIngredient(i))),
  ];
  const ingredients = [first, second].filter((i): i is ItemId => i !== '');
  const cook = cooks.find((c) => c.human.id === cookId)?.human;
  const reason = over
    ? GAME_OVER_REASON
    : cook
      ? // Someone busy can still be picked: the start takes them off their other job.
        canStartCooking(takeOffJobs(game, cook.id), cook.id, ingredients)
      : 'Pick a cook.';
  const chances = cook && ingredients.length > 0 ? mealChances(cook, ingredients.length) : null;

  const ingredientSelect = (
    label: string,
    value: ItemId | '',
    onChange: (v: ItemId | '') => void,
    none: string,
  ) => (
    <label className="flex w-full items-center gap-2 text-muted">
      <span className="w-26 shrink-0">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={over}
        onChange={(e) => onChange(e.target.value as ItemId | '')}
        className="field min-w-0 flex-1"
      >
        <option value="">{none}</option>
        {options.map((item) => (
          <option key={item} value={item}>
            {ITEMS[item].name} ({countItem(game.baseInventory, item)})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section aria-label="Cooking" className="border-t border-hair pt-1 pb-3 first:border-t-0">
      {heading}
      {options.length === 0 ? (
        <p className="text-muted">No food in base storage to cook with.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex w-full items-center gap-2 text-muted">
            <span className="w-26 shrink-0">Cook</span>
            <select
              aria-label="Cook"
              value={cookId}
              disabled={over}
              onChange={(e) => setCookId(e.target.value)}
              className="field min-w-0 flex-1"
            >
              <option value="">Pick a cook…</option>
              {cooks.map(({ human: h, free, resting }) => (
                <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                  {fullName(h)}
                  {busyWord({ free, resting })}
                </option>
              ))}
            </select>
          </label>
          {ingredientSelect('Ingredient 1', first, setFirst, 'Pick…')}
          {ingredientSelect('Ingredient 2', second, setSecond, 'None')}
          <ButtonTip content={reason} disabled={reason !== null} className="ml-auto inline-flex">
            <button
              type="button"
              disabled={reason !== null}
              onClick={() => {
                if (!cook) return;
                const refused = start(cook.id, ingredients);
                setError(refused);
                if (!refused) {
                  setCookId('');
                  setFirst('');
                  setSecond('');
                }
              }}
              className="btn"
            >
              Cook
            </button>
          </ButtonTip>
        </div>
      )}
      {options.length > 0 && (reason || chances) && (
        <p className="mt-1.5 text-sm text-muted" data-testid="cooking-hint">
          {reason ?? (chances && mealOutcome(chances, ingredients.length))}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
