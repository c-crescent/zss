import { create } from 'zustand';
import type { ColourTagId, FacilityId, ItemId, MissionKindId, StartingPackageId } from '@/content';
import { AUTOSAVE_SLOT, loadGame, saveGame } from '@/persistence/db';
import {
  acceptNpc,
  applyMedicine,
  eatFood,
  equipWeapon,
  repairWeapon,
  storeMaterials,
  setFortifying,
  canRenameBase,
  renameBase,
  canSetColourTag,
  setColourTag,
  canStartCooking,
  startCooking,
  cancelCooking,
  canTrade,
  canFortify,
  trade,
  assignBuilder,
  declineNpc,
  intimidateNpc,
  persuadeNpc,
  assignToOrders,
  canSpendSkillPoints,
  canAssignBuilder,
  cancelConstruction,
  canAssign,
  generateSeed,
  isGameOver,
  normalizeSeed,
  recruitCandidates,
  startingPackageOffer,
  leaveLocation,
  lootStack,
  newGame,
  resolveTurn,
  spendSkillPoints,
  startBuilding,
  canUpgrade,
  startUpgrade,
  takeFromBase,
  transferStack,
  unassignFromOrders,
  type GameState,
  type Human,
  type HumanId,
  type LocationId,
  type MissionOrder,
  type SkillAllocation,
  type Tactic,
  type TradeOffer,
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
  /** What each group facing a horde will do when the turn ends (default: fight). Not saved. */
  tactics: Record<string, Tactic>;
  /**
   * The survivor panel: survivors to show, one at a time (the first is
   * showing; closing it moves on to the next), or null when it's closed.
   * `levelUp` marks panels opened because those survivors just levelled up.
   */
  survivorPanel: { queue: HumanId[]; levelUp: boolean } | null;
  /** The game-over popup: shown once the run is over, until the player closes it. Not saved. */
  gameOverOpen: boolean;
  /** Opens or closes the game-over popup (it only shows while the run is over). */
  setGameOverOpen: (open: boolean) => void;

  /** Assigns a survivor to a mission. Returns why it isn't allowed, or null. */
  assign: (humanId: HumanId, locationId: LocationId, kind: MissionKindId) => string | null;
  unassign: (humanId: HumanId) => void;
  /** Chooses fight or flee for a group facing a horde, for this turn. */
  setTactic: (missionId: string, tactic: Tactic) => void;
  /** Takes items from a location the survivor is visiting. Instant; may alert the horde. */
  loot: (locationId: string, stackIndex: number, humanId: HumanId, quantity: number) => boolean;
  /** Accepts (true) or turns down (false) a friendly survivor's offer to join. Instant. */
  answerNpcOffer: (locationId: string, accept: boolean) => void;
  /** Asks a neutral survivor to join (one try). Returns true if they joined. Instant. */
  persuadeNpc: (locationId: string) => boolean;
  /** Scares off a hostile survivor. Returns false if it went wrong (horde alerted). Instant. */
  intimidateNpc: (locationId: string) => boolean;
  /** Assigns (true) or takes off (false) a survivor fortifying the base. Returns why not, or null. */
  setFortifying: (humanId: HumanId, on: boolean) => string | null;
  /** Sets a survivor to cook a meal from 1–2 base-stored ingredients this turn. Returns why not, or null. */
  startCooking: (humanId: HumanId, ingredients: ItemId[]) => string | null;
  /** Takes the cook off cooking (nothing is used). Instant. */
  cancelCooking: () => void;
  /** Tags a survivor with a colour, or clears it (null). Instant, cosmetic. */
  setColourTag: (humanId: HumanId, tag: ColourTagId | null) => void;
  /** Gives the base a new name. Returns why not, or null. Instant. */
  renameBase: (name: string) => string | null;
  /** Trades with the caravan at the base. Returns why not, or null. Instant. */
  tradeWithCaravan: (offer: TradeOffer) => string | null;
  /** A survivor at base puts every material they carry into storage. Instant. */
  storeMaterials: (humanId: HumanId) => void;
  /** A survivor uses one repair item (Whetstone, Ammo…) on a weapon of theirs. Instant. */
  repairWith: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor equips the weapon at `stackIndex` of their inventory. Instant. */
  equipWeapon: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor uses one of a medicine stack in their inventory. Instant. */
  takeMedicine: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor eats or drinks one of a food stack in their inventory. Instant. */
  eat: (humanId: HumanId, stackIndex: number) => void;
  /** Sends a visiting group home. Instant. */
  leave: (locationId: string) => void;
  /** Spends a survivor's skill points. Returns why not, or null. */
  spendSkills: (humanId: HumanId, allocation: SkillAllocation) => string | null;
  /** Opens a survivor's panel (their full details). */
  openSurvivor: (humanId: HumanId) => void;
  /** Closes the survivor showing; the next one queued (if any) opens. */
  closeSurvivor: () => void;
  /** Moves items from a survivor's stack to wherever they are (base or location). Instant. */
  transferItem: (humanId: HumanId, stackIndex: number, quantity: number) => void;
  /** Starts building a facility (uses its materials now; needs a builder to progress). */
  build: (facility: FacilityId) => void;
  /** Starts upgrading a built facility to its next level (half the materials and time). Returns why not, or null. */
  upgrade: (facility: FacilityId) => string | null;
  /** Sets (or, with null, removes) a construction's one builder. Returns why not, or null. */
  setBuilder: (facility: FacilityId, humanId: HumanId | null) => string | null;
  /** Cancels a construction; its materials go back to the base. */
  cancelBuild: (facility: FacilityId) => void;
  /** Moves items from a base stack to a survivor at base. Instant. */
  takeFromBase: (stackIndex: number, humanId: HumanId, quantity: number) => void;
  endTurn: () => void;
  /**
   * Starts a new run straight away, with a default group and the first
   * package on offer (no picking). With no seed (or a blank one), a random
   * seed is used. Mostly for tests.
   */
  startNewGame: (seed?: string) => void;
  /**
   * Recruitment for a new run in progress, or null: candidates by round
   * (from the seed), who has been picked so far, and the starting packages
   * on offer (chosen once every round is picked). Not saved.
   */
  recruit: {
    seed: string;
    rounds: Human[][];
    picked: Human[];
    packages: StartingPackageId[];
  } | null;
  /** Starts the new-run flow: pick a survivor from each round, then a starting package. */
  beginRecruitment: (seed?: string) => void;
  /** Picks a candidate for the current round; after the last round, packages are offered. */
  recruitSurvivor: (candidateId: HumanId) => void;
  /** Picks one of the starting packages on offer, once the group is complete; the run starts. */
  chooseStartingPackage: (id: StartingPackageId) => void;
  loadAutosave: () => Promise<void>;
}

// The only place a seed is chosen at random. Everything after this is
// determined by the seed.
const randomSeed = () => generateSeed(Math.random);

// The game shown before anything is loaded or started. If there's no
// autosave, loadAutosave() replaces it by starting the recruit flow.
const placeholderGame = newGame(randomSeed());

export const useGameStore = create<GameStore>()((set, get) => ({
  game: placeholderGame,
  recruit: null,
  orders: [],
  tactics: {},
  survivorPanel: null,
  gameOverOpen: true,

  setGameOverOpen: (open) => set({ gameOverOpen: open }),

  assign: (humanId, locationId, kind) => {
    const { game, orders } = get();
    const error = canAssign(game, humanId, locationId, kind, orders);
    if (!error) set((s) => ({ orders: assignToOrders(s.orders, humanId, locationId, kind) }));
    return error;
  },

  unassign: (humanId) => set((s) => ({ orders: unassignFromOrders(s.orders, humanId) })),

  setTactic: (missionId, tactic) =>
    set((s) => ({ tactics: { ...s.tactics, [missionId]: tactic } })),

  loot: (locationId, stackIndex, humanId, quantity) => {
    const { state, alerted } = lootStack(get().game, locationId, stackIndex, humanId, quantity);
    set({ game: state });
    void saveGame(AUTOSAVE_SLOT, state);
    return alerted;
  },

  spendSkills: (humanId, allocation) => {
    const error = canSpendSkillPoints(get().game, humanId, allocation);
    if (error) return error;
    const game = spendSkillPoints(get().game, humanId, allocation);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
  },

  openSurvivor: (humanId) => set({ survivorPanel: { queue: [humanId], levelUp: false } }),
  closeSurvivor: () =>
    set((s) => {
      const rest = s.survivorPanel?.queue.slice(1) ?? [];
      return {
        survivorPanel:
          rest.length > 0 && s.survivorPanel ? { ...s.survivorPanel, queue: rest } : null,
      };
    }),

  answerNpcOffer: (locationId, accept) => {
    const game = (accept ? acceptNpc : declineNpc)(get().game, locationId);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  persuadeNpc: (locationId) => {
    const { state, joined } = persuadeNpc(get().game, locationId);
    set({ game: state });
    void saveGame(AUTOSAVE_SLOT, state);
    return joined;
  },

  intimidateNpc: (locationId) => {
    const { state, quietly } = intimidateNpc(get().game, locationId);
    set({ game: state });
    void saveGame(AUTOSAVE_SLOT, state);
    return quietly;
  },

  setFortifying: (humanId, on) => {
    const error = on ? canFortify(get().game, humanId) : null;
    if (error) return error;
    const game = setFortifying(get().game, humanId, on);
    // A fortifier stays at the base, so drop any mission they were set up for.
    set({ game, orders: on ? unassignFromOrders(get().orders, humanId) : get().orders });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
  },

  startCooking: (humanId, ingredients) => {
    const error = canStartCooking(get().game, humanId, ingredients);
    if (error) return error;
    const game = startCooking(get().game, humanId, ingredients);
    // The cook stays at the base, so drop any mission they were set up for.
    set({ game, orders: unassignFromOrders(get().orders, humanId) });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
  },

  cancelCooking: () => {
    const game = cancelCooking(get().game);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  setColourTag: (humanId, tag) => {
    if (canSetColourTag(get().game, humanId, tag)) return;
    const game = setColourTag(get().game, humanId, tag);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  renameBase: (name) => {
    const error = canRenameBase(get().game, name);
    if (error) return error;
    const game = renameBase(get().game, name);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
  },

  tradeWithCaravan: (offer) => {
    const error = canTrade(get().game, offer);
    if (error) return error;
    const game = trade(get().game, offer);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
  },

  storeMaterials: (humanId) => {
    const game = storeMaterials(get().game, humanId);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  repairWith: (humanId, stackIndex) => {
    const game = repairWeapon(get().game, humanId, stackIndex);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  equipWeapon: (humanId, stackIndex) => {
    const game = equipWeapon(get().game, humanId, stackIndex);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  takeMedicine: (humanId, stackIndex) => {
    const game = applyMedicine(get().game, humanId, stackIndex);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  eat: (humanId, stackIndex) => {
    const game = eatFood(get().game, humanId, stackIndex);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  leave: (locationId) => {
    const game = leaveLocation(get().game, locationId);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
  },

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

  upgrade: (facility) => {
    const error = canUpgrade(get().game, facility);
    if (error) return error;
    const game = startUpgrade(get().game, facility);
    set({ game });
    void saveGame(AUTOSAVE_SLOT, game);
    return null;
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
    const { game, orders, tactics } = get();
    if (isGameOver(game)) return; // nothing more can happen once everyone has died
    const next = resolveTurn(game, orders, tactics);
    // Anyone who levelled up this turn gets the level-up panel.
    const levelledUp = next.humans
      .filter((h) => h.stats.level > (game.humans.find((x) => x.id === h.id)?.stats.level ?? 0))
      .map((h) => h.id);
    set({
      game: next,
      orders: [],
      tactics: {},
      ...(levelledUp.length > 0 ? { survivorPanel: { queue: levelledUp, levelUp: true } } : {}),
    });
    void saveGame(AUTOSAVE_SLOT, next);
  },

  startNewGame: (seed) => {
    const chosen = normalizeSeed(seed?.trim() ? seed : randomSeed());
    const game = newGame(chosen, undefined, startingPackageOffer(chosen)[0]);
    set({ game, orders: [], tactics: {}, survivorPanel: null, gameOverOpen: true });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  beginRecruitment: (seed) => {
    const chosen = normalizeSeed(seed?.trim() ? seed : randomSeed());
    set({
      recruit: {
        seed: chosen,
        rounds: recruitCandidates(chosen),
        picked: [],
        packages: startingPackageOffer(chosen),
      },
    });
  },

  recruitSurvivor: (candidateId) => {
    const { recruit } = get();
    if (!recruit) return;
    const round = recruit.rounds[recruit.picked.length];
    const pick = round?.find((h) => h.id === candidateId);
    if (!pick) return;
    // Once the last round is picked, the panel offers the starting packages.
    set({ recruit: { ...recruit, picked: [...recruit.picked, pick] } });
  },

  chooseStartingPackage: (id) => {
    const { recruit } = get();
    if (!recruit || recruit.picked.length < recruit.rounds.length) return;
    if (!recruit.packages.includes(id)) return;
    // The group and supplies are chosen: start the run.
    const game = newGame(recruit.seed, recruit.picked, id);
    set({
      game,
      recruit: null,
      orders: [],
      tactics: {},
      survivorPanel: null,
      gameOverOpen: true,
    });
    void saveGame(AUTOSAVE_SLOT, game);
  },

  loadAutosave: async () => {
    // A save that fails validation (e.g. from an older dev build) is ignored.
    const saved = await loadGame(AUTOSAVE_SLOT).catch(() => null);
    if (saved) {
      set({ game: saved, orders: [], tactics: {}, survivorPanel: null, gameOverOpen: true });
    } else if (get().game === placeholderGame && !get().recruit) {
      // First time playing (nothing saved, nothing started): recruit a group.
      get().beginRecruitment();
    }
  },
}));

/** True once everyone has died: the UI disables every action button. */
export const useGameOver = () => useGameStore((s) => isGameOver(s.game));
