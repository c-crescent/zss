import { create } from 'zustand';
import type { FacilityId, MissionKindId } from '@/content';
import { AUTOSAVE_SLOT, loadGame, saveGame } from '@/persistence/db';
import {
  assignBuilder,
  assignToOrders,
  canAssignBuilder,
  cancelConstruction,
  canAssign,
  generateSeed,
  newGame,
  resolveTurn,
  startBuilding,
  takeFromBase,
  transferStack,
  unassignFromOrders,
  type GameState,
  type HumanId,
  type LocationId,
  type MissionOrder,
} from '@/sim';

/**
 * The bridge between the simulation and the UI.
 *
 * Holds the current GameState plus UI-only state: the mission orders the
 * player is setting up this turn. Game rules do NOT live here: the store
 * asks src/sim whether something is allowed, and the game only changes
 * through resolveTurn().
 */
interface GameStore {
  game: GameState;
  /** Missions set up this turn; they leave when the turn ends. Not saved. */
  orders: MissionOrder[];

  /** Assigns a survivor to a mission. Returns why it isn't allowed, or null. */
  assign: (humanId: HumanId, locationId: LocationId, kind: MissionKindId) => string | null;
  unassign: (humanId: HumanId) => void;
  /** Moves items from a survivor's stack to wherever they are (base or location). Instant. */
  transferItem: (humanId: HumanId, stackIndex: number, quantity: number) => void;
  /** Starts building a facility (uses its materials now; needs a builder to progress). */
  build: (facility: FacilityId) => void;
  /** Sets (or, with null, removes) a construction's one builder. Returns why not, or null. */
  setBuilder: (facility: FacilityId, humanId: HumanId | null) => string | null;
  /** Cancels a construction; its materials go back to the base. */
  cancelBuild: (facility: FacilityId) => void;
  /** Moves items from a base stack to a survivor at base. Instant. */
  takeFromBase: (stackIndex: number, humanId: HumanId, quantity: number) => void;
  endTurn: () => void;
  /** Starts a new run. With no seed (or a blank one), a random seed is used. */
  startNewGame: (seed?: string) => void;
  loadAutosave: () => Promise<void>;
}

// The only place a seed is chosen at random. Everything after this is
// determined by the seed.
const randomSeed = () => generateSeed(Math.random);

export const useGameStore = create<GameStore>()((set, get) => ({
  game: newGame(randomSeed()),
  orders: [],

  assign: (humanId, locationId, kind) => {
    const { game, orders } = get();
    const error = canAssign(game, humanId, locationId, kind, orders);
    if (!error) set((s) => ({ orders: assignToOrders(s.orders, humanId, locationId, kind) }));
    return error;
  },

  unassign: (humanId) => set((s) => ({ orders: unassignFromOrders(s.orders, humanId) })),

  transferItem: (humanId, stackIndex, quantity) => {
    const game = transferStack(get().game, humanId, stackIndex, quantity);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  build: (facility) => {
    const game = startBuilding(get().game, facility);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  setBuilder: (facility, humanId) => {
    const { game, orders } = get();
    const error = humanId === null ? null : canAssignBuilder(game, facility, humanId);
    if (error) return error;
    const next = assignBuilder(game, facility, humanId);
    // A builder stays at the base, so drop any mission they were set up for.
    set({ game: next, orders: humanId ? unassignFromOrders(orders, humanId) : orders });
    void saveGame(AUTOSAVE_SLOT, next);
    return null;
  },

  cancelBuild: (facility) => {
    const game = cancelConstruction(get().game, facility);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  takeFromBase: (stackIndex, humanId, quantity) => {
    const game = takeFromBase(get().game, stackIndex, humanId, quantity);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  endTurn: () => {
    const { game, orders } = get();
    const next = resolveTurn(game, orders);
    set({ game: next, orders: [] });
    void saveGame(AUTOSAVE_SLOT, next);
  },

  startNewGame: (seed) => {
    const game = newGame(seed?.trim() ? seed : randomSeed());
    set({ game, orders: [] });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  loadAutosave: async () => {
    // A save that fails validation (e.g. from an older dev build) is ignored.
    const saved = await loadGame(AUTOSAVE_SLOT).catch(() => null);
    if (saved) set({ game: saved, orders: [] });
  },
}));
