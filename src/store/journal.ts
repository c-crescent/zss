import { ENDINGS, FACILITIES, ITEMS, MISSION_KINDS, storyEventDef, type ItemId } from '@/content';
import { AUTOSAVE_SLOT, saveGame } from '@/persistence/db';
import {
  cameByRadio,
  recordJournal,
  storyDoer,
  storyText,
  type GameState,
  type MissionOrder,
} from '@/sim';
import type { GameStore } from './gameStore';

/**
 * The run journal's writer (see src/sim/journal.ts). Every player action
 * listed in DESCRIBE is wrapped: after it runs, an entry saying what the
 * player did, in words, is added to the game's journal and the game saved.
 * An action the game refused (it returns a reason) is recorded with that
 * reason. Orders for a mission, rest and fight/flee choices aren't entries
 * of their own: they're recorded when the turn ends (endTurn), which is when
 * they take effect. Cosmetic actions (colour tags, pictures) and opening
 * panels aren't recorded.
 */

type Get = () => GameStore;
type Set = (partial: Partial<GameStore>) => void;

type ActionName = {
  [K in keyof GameStore]: GameStore[K] extends (...args: never[]) => unknown ? K : never;
}[keyof GameStore];

type Describer<K extends ActionName> = (
  game: GameState,
  args: Parameters<GameStore[K]>,
  result: ReturnType<GameStore[K]>,
  store: GameStore,
) => string;

const who = (g: GameState, id: string) => g.humans.find((h) => h.id === id)?.info.firstName ?? id;
const place = (g: GameState, id: string) => g.locations.find((l) => l.id === id)?.name ?? id;
const facility = (id: keyof typeof FACILITIES) => FACILITIES[id].name;
const itemOf = (g: GameState, humanId: string, index: number) => {
  const stack = g.humans.find((h) => h.id === humanId)?.inventory[index];
  return stack ? ITEMS[stack.item].name : 'an item';
};
const itemName = (id: ItemId | undefined) => (id ? ITEMS[id].name : 'an item');
const list = (items: readonly ItemId[]) => items.map((i) => ITEMS[i].name).join(', ');
const orderText = (g: GameState, o: MissionOrder) =>
  `${o.humanIds.map((id) => who(g, id)).join(' and ')} → ${MISSION_KINDS[o.kind].name} at ${place(g, o.locationId)}`;

/** One describer per recorded action. */
const DESCRIBE: { [K in ActionName]?: Describer<K> } = {
  endTurn: () => '', // described by endTurnNote, before its orders are cleared
  loot: (g, [loc, index, human, qty], alerted) => {
    const stack = g.locations.find((l) => l.id === loc)?.hidden.items[index];
    const item = stack ? ITEMS[stack.item].name : 'an item';
    return `${who(g, human)} takes ${qty} ${item} at ${place(g, loc)}${alerted ? ' (the horde was alerted)' : ''}`;
  },
  answerNpcOffer: (g, [loc, accept]) =>
    `${accept ? 'Welcomes' : 'Turns away'} the survivor at ${place(g, loc)}`,
  answerRadioRecruit: (g, [accept]) =>
    `${accept ? 'Welcomes' : 'Turns away'} the survivor ${g.radioRecruit && !cameByRadio(g.radioRecruit) ? 'at the gate' : 'from the radio'}`,
  answerRoad: (_g, [ending]) => `Answers the trucks: ${ENDINGS[ending].label}`,
  answerStoryEvent: (g, [choice]) => {
    const def = g.story.event && storyEventDef(g.story.event.id);
    const picked = def?.choices[choice];
    if (!picked) return 'Answers a story event';
    return `Story event "${def.title}": ${storyText(picked.label, storyDoer(g, picked)?.info.firstName ?? null)}`;
  },
  persuadeNpc: (g, [loc], joined) =>
    `Asks the survivor at ${place(g, loc)} to join${joined ? ' (they joined)' : ' (they refused)'}`,
  intimidateNpc: (g, [loc], ok) =>
    `Scares off the hostile survivor at ${place(g, loc)}${ok ? '' : ' (it went wrong)'}`,
  attackNpc: (g, [loc]) => `Attacks the hostile survivor at ${place(g, loc)}`,
  startCooking: (g, [human, ingredients]) => `${who(g, human)} cooks ${list(ingredients)}`,
  cancelCooking: () => 'Stops the cooking',
  startCrafting: (g, [human, item]) => `${who(g, human)} crafts ${ITEMS[item].name}`,
  assignCrafter: (g, [human]) => `${who(g, human)} takes over the crafting`,
  cancelCrafting: () => 'Stops the crafting',
  setTrainee: (g, [human]) => (human ? `${who(g, human)} trains` : 'Stops the training'),
  renameBase: (_g, [name]) => `Renames the base to "${name}"`,
  renameHuman: (g, [human, name]) => `Renames ${who(g, human)} to "${name}"`,
  tradeWithCaravan: (g, [offer]) => {
    const stock = g.caravan?.stock ?? [];
    const buy = offer.buy.map((l) => `${l.quantity} ${itemName(stock[l.index]?.item)}`);
    const pay = offer.pay.map((l) => {
      const from =
        l.from === 'base'
          ? g.baseInventory
          : (g.humans.find((h) => h.id === l.from)?.inventory ?? []);
      return `${l.quantity} ${itemName(from[l.index]?.item)}`;
    });
    return `Trades with the caravan: buys ${buy.join(', ') || 'nothing'} for ${pay.join(', ') || 'nothing'}`;
  },
  storeAllItems: (_g, [filter]) =>
    `Everyone stores ${filter === 'all' ? 'everything' : `their ${filter}`} at the base`,
  repairWith: (g, [human, index]) => `${who(g, human)} repairs with ${itemOf(g, human, index)}`,
  study: (g, [human, index]) => `${who(g, human)} studies ${itemOf(g, human, index)}`,
  equipWeapon: (g, [human, index]) => `${who(g, human)} equips ${itemOf(g, human, index)}`,
  takeMedicine: (g, [human, index]) => `${who(g, human)} takes ${itemOf(g, human, index)}`,
  amputate: (g, [human]) => `Cuts out ${who(g, human)}'s bite`,
  putDown: (g, [human]) => `Puts down ${who(g, human)}`,
  exileHuman: (g, [human]) => `Exiles ${who(g, human)}`,
  eat: (g, [human, index]) => `${who(g, human)} eats ${itemOf(g, human, index)}`,
  fillNeed: (g, [human, need]) =>
    `${who(g, human)} ${need === 'hunger' ? 'eats' : need === 'thirst' ? 'drinks' : 'heals'} until full`,
  restoreAll: (g, [human]) => `${who(g, human)} restores health, hunger and thirst`,
  leave: (g, [loc]) => `Sends the group home from ${place(g, loc)}`,
  spendSkills: (g, [human, allocation]) =>
    `${who(g, human)} spends skill points: ${
      Object.entries(allocation)
        .filter(([, n]) => (n ?? 0) > 0)
        .map(([skill, n]) => `${skill} +${n}`)
        .join(', ') || 'none'
    }`,
  transferItem: (g, [human, index, qty]) =>
    `${who(g, human)} drops ${qty} ${itemOf(g, human, index)}`,
  build: (_g, [f]) => `Starts building the ${facility(f)}`,
  upgrade: (_g, [f]) => `Upgrades the ${facility(f)}`,
  repairDefence: () => 'Repairs the Static Defence',
  demolish: (_g, [f]) => `Demolishes the ${facility(f)}`,
  fuelGenerator: (_g, [qty]) => `Fuels the Generator with ${qty ?? 1} Gas Can`,
  setGeneratorOn: (_g, [on]) => `Switches the Generator ${on ? 'on' : 'off'}`,
  setBuilder: (g, [f, human]) =>
    human
      ? `${who(g, human)} works on the ${facility(f)}`
      : `Takes the builder off the ${facility(f)}`,
  cancelBuild: (_g, [f]) => `Cancels the work on the ${facility(f)}`,
  takeFromBase: (g, [index, human, qty]) =>
    `${who(g, human)} takes ${qty} ${itemName(g.baseInventory[index]?.item)} from the base`,
  chooseStartingPackage: (_g, [id], _r, store) =>
    `Starts the run with ${store.recruit?.picked.map((h) => h.info.firstName).join(', ') ?? 'a group'} and the ${id} package`,
  startNewGame: () => 'Starts a run',
};

/**
 * Wraps the recorded actions of a store so each adds a journal entry.
 * `endTurn` is described before it runs (its orders are cleared by it).
 */
export function journalActions(set: Set, get: Get, store: GameStore): GameStore {
  const wrapped = { ...store } as Record<string, unknown>;
  for (const name of Object.keys(DESCRIBE) as ActionName[]) {
    const original = store[name] as (...args: unknown[]) => unknown;
    wrapped[name] = (...args: unknown[]) => {
      const before = get();
      const turn = before.game.turnsElapsed;
      const turnNote = name === 'endTurn' ? endTurnNote(before) : null;
      const result = original(...args);
      const after = get();
      const refused = typeof result === 'string' ? result : undefined;
      // An action that changed nothing and wasn't refused with a reason did nothing worth noting.
      if (!refused && after.game === before.game) return result;
      const describe = DESCRIBE[name] as (
        g: GameState,
        a: unknown[],
        r: unknown,
        s: GameStore,
      ) => string;
      // Describe from the state before the action, where the stacks and survivors still are.
      const note = turnNote ?? describe(before.game, args, result, before);
      const game = recordJournal(after.game, {
        turn: name === 'startNewGame' || name === 'chooseStartingPackage' ? 0 : turn,
        action: name,
        note,
        ...(refused ? { refused } : {}),
      });
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return result;
    };
  }
  return wrapped as unknown as GameStore;
}

/** What the player ordered as the turn ends: missions, rests and horde tactics. */
function endTurnNote(store: GameStore): string {
  const g = store.game;
  const parts = [
    ...store.orders.map((o) => orderText(g, o)),
    ...(store.rests.length > 0 ? [`rest: ${store.rests.map((id) => who(g, id)).join(', ')}`] : []),
    ...Object.entries(store.tactics).map(([, t]) => `horde: ${t}`),
  ];
  return `Ends the turn${parts.length > 0 ? `: ${parts.join('; ')}` : ' with no orders'}`;
}
