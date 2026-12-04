import { FACILITY_EFFECTS, ITEMS } from '@/content';
import { countItem, removeItem, traitMod, type HumanId } from '../humans';
import { addLog } from '../log';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import { facilityLevel } from './building';
import { hasElectricity } from './generator';

/**
 * Hot showers: a Latrine & Showers at level 2 (FACILITY_EFFECTS.latrine),
 * while the base has electricity. Automatic: no order, just resting at home.
 */

const RULES = FACILITY_EFFECTS.latrine;

/** Whether the base has working hot showers right now. */
export function hasHotShowers(
  state: Pick<GameState, 'base' | 'weather' | 'turnsElapsed'>,
): boolean {
  return facilityLevel(state, 'latrine') >= RULES.showerLevel && hasElectricity(state);
}

/** The first turn `humanId` can shower again (now, if they never have). */
export function nextShowerTurn(state: Pick<GameState, 'base'>, humanId: HumanId): number {
  const last = state.base.showeredAtTurn[humanId];
  return last === undefined ? 0 : last + RULES.showerEveryTurns;
}

/**
 * Turn phase: each survivor in `resting` who is at the base, has trauma and
 * hasn't showered in RULES.showerEveryTurns turns takes a hot shower: less
 * trauma, one Water Bottle from base storage. No water left, no shower.
 * Survivors who are gone are dropped from base.showeredAtTurn.
 */
export function takeShowers(draft: GameState, resting: ReadonlySet<HumanId>): void {
  const alive = new Set(draft.humans.map((h) => h.id));
  draft.base.showeredAtTurn = Object.fromEntries(
    Object.entries(draft.base.showeredAtTurn).filter(([id]) => alive.has(id)),
  );
  if (!hasHotShowers(draft)) return;
  const now = draft.turnsElapsed;
  for (const human of humansAtBase(draft)) {
    if (!resting.has(human.id) || human.stats.trauma <= 0) continue;
    if (now < nextShowerTurn(draft, human.id)) continue;
    if (countItem(draft.baseInventory, RULES.showerItem) < RULES.showerWater) break;
    draft.baseInventory = removeItem(draft.baseInventory, RULES.showerItem, RULES.showerWater);
    human.stats.trauma = Math.max(
      0,
      human.stats.trauma - (RULES.showerTrauma + traitMod(human, 'showerTrauma')), // Fastidious
    );
    draft.base.showeredAtTurn[human.id] = now;
    addLog(draft, {
      turn: now,
      tone: 'success',
      message: `${human.info.firstName} took a hot shower (used a ${ITEMS[RULES.showerItem].name}) and feels a little more human.`,
    });
  }
}
