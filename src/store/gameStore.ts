import { create } from 'zustand';
import type {
  ColourTagId,
  FacilityId,
  ItemCategoryId,
  ItemId,
  MissionKindId,
  StartingPackageId,
  EndingId,
} from '@/content';
import {
  AUTOSAVE_SLOT,
  loadAutosaveWithRecovery,
  saveGame,
  type LoadNotice,
} from '@/persistence/db';
import { journalActions } from './journal';
import {
  acceptNpc,
  acceptRadioRecruit,
  answerRoad,
  answerStoryEvent,
  closeStoryEvent,
  declineRadioRecruit,
  amputate,
  applyMedicine,
  putDown,
  exileHuman,
  eatFood,
  canFillNeed,
  fillNeed,
  canRestoreAll,
  restoreAll,
  type FillableNeed,
  equipWeapon,
  repairWeapon,
  applySkillItem,
  storeAll,
  canRenameBase,
  canRenameHuman,
  renameBase,
  renameHuman,
  canSetColourTag,
  canRemoveThumbnail,
  canSetThumbnail,
  removeThumbnail,
  setThumbnail,
  setColourTag,
  canStartCooking,
  startCooking,
  cancelCooking,
  canStartCrafting,
  startCrafting,
  canAssignCrafter,
  assignCrafter,
  cancelCrafting,
  canTrade,
  canRepairDefence,
  canTrain,
  setTrainee,
  canFuelGenerator,
  fuelGenerator,
  canSwitchGenerator,
  setGeneratorOn,
  startDefenceRepair,
  canRest,
  setRestOrder,
  withAutoRest,
  trade,
  assignBuilder,
  declineNpc,
  intimidateNpc,
  attackNpc,
  persuadeNpc,
  assignToOrders,
  takeOffJobs,
  canSpendSkillPoints,
  canAssignBuilder,
  cancelConstruction,
  canAssign,
  generateSeed,
  isGameOver,
  readStory,
  normalizeSeed,
  recruitCandidates,
  startingPackageOffer,
  leaveLocation,
  lootAllOf,
  lootStack,
  newGame,
  resolveTurn,
  spendSkillPoints,
  startBuilding,
  canUpgrade,
  startUpgrade,
  canDemolish,
  startDemolition,
  takeAllFromBase,
  takeFromBase,
  dropAllOf,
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
  type StoreFilter,
} from '@/sim';

/**
 * The bridge between the simulation and the UI.
 *
 * Holds the current GameState plus UI-only state: the mission and rest
 * orders the player is setting up this turn. Game rules do NOT live here: the store
 * asks src/sim whether something is allowed, and the game only changes
 * through resolveTurn().
 */
export interface GameStore {
  game: GameState;
  /** Missions set up this turn; they leave when the turn ends. Not saved. */
  orders: MissionOrder[];
  /**
   * Auto-Rest (cog menu): when on, End turn orders every idle survivor who
   * can rest to rest, without asking. A player preference, kept in
   * localStorage, not in the save.
   */
  autoRest: boolean;
  setAutoRest: (on: boolean) => void;
  /** Survivors ordered to rest this turn (see sim/rest.ts); cleared when the turn ends. Not saved. */
  rests: HumanId[];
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
  /** Set when the autosave couldn't be read on load (see persistence/db.ts); cleared by the player. Not saved. */
  saveNotice: LoadNotice | null;
  /** Opens or closes the game-over popup (it only shows while the run is over). */
  setGameOverOpen: (open: boolean) => void;
  /** The waiting milestone story (GameState.story) has been read or the victory screen closed. */
  dismissStory: () => void;
  /** Answers the winning story: take the seats (the run ends, won) or stay. Leads to the victory screen. Instant. */
  answerRoad: (ending: EndingId) => void;
  /** Answers the story event in front of the player with one of its choices. Instant. */
  answerStoryEvent: (choice: string) => void;
  /** The answered story event has been read. */
  closeStoryEvent: () => void;
  dismissSaveNotice: () => void;

  /** Assigns a survivor to a mission. Returns why it isn't allowed, or null. */
  assign: (humanId: HumanId, locationId: LocationId, kind: MissionKindId) => string | null;
  unassign: (humanId: HumanId) => void;
  /** Orders (true) or cancels (false) an idle survivor's rest this turn. Returns why not, or null. */
  setResting: (humanId: HumanId, on: boolean) => string | null;
  /** Chooses fight or flee for a group facing a horde, for this turn. */
  setTactic: (missionId: string, tactic: Tactic) => void;
  /** Takes items from a location the survivor is visiting. Instant; may alert the horde. */
  loot: (locationId: string, stackIndex: number, humanId: HumanId, quantity: number) => boolean;
  /** Takes every stack of an item from a quiet location (no alert roll). Instant. */
  lootAll: (locationId: string, humanId: HumanId, category: ItemCategoryId) => void;
  /** Accepts (true) or turns down (false) a friendly survivor's offer to join. Instant. */
  answerNpcOffer: (locationId: string, accept: boolean) => void;
  /** Takes in (true) or turns away (false) the survivor who answered the radio tower. Instant. */
  answerRadioRecruit: (accept: boolean) => void;
  /** Asks a neutral survivor to join (one try). Returns true if they joined. Instant. */
  persuadeNpc: (locationId: string) => boolean;
  /** Scares off a hostile survivor. Returns false if it went wrong (horde alerted). Instant. */
  intimidateNpc: (locationId: string) => boolean;
  /** Attacks a hostile survivor on purpose: +1 stress and +1 trauma for the group, and the fight starts. Instant. */
  attackNpc: (locationId: string) => void;
  /** Sets a survivor to cook a meal from 1–2 base-stored ingredients this turn. Returns why not, or null. */
  startCooking: (humanId: HumanId, ingredients: ItemId[]) => string | null;
  /** Takes the cook off cooking (nothing is used). Instant. */
  cancelCooking: () => void;
  /** Sets a survivor to craft `item` at the Workshop, using its materials. Returns why not, or null. */
  startCrafting: (humanId: HumanId, item: ItemId) => string | null;
  /** Puts a survivor on the current craft (one whose crafter is gone). Returns why not, or null. */
  assignCrafter: (humanId: HumanId) => string | null;
  /** Stops the current craft and returns its materials to base storage. Instant. */
  cancelCrafting: () => void;
  /** Assigns a survivor to train at the Training Area, or (null) takes the trainee off. Returns why not, or null. */
  setTrainee: (humanId: HumanId | null) => string | null;
  /** Tags a survivor with a colour, or clears it (null). Instant, cosmetic. */
  setColourTag: (humanId: HumanId, tag: ColourTagId | null) => void;
  /** Gives a survivor a picture (a PNG data URL), or clears it with null. Returns a refusal reason, or null. */
  setThumbnail: (humanId: HumanId, url: string | null) => string | null;
  /** Deletes a picture from the library; survivors using it lose it. Returns a refusal reason, or null. */
  removeThumbnail: (url: string) => string | null;
  /** Gives the base a new name. Returns why not, or null. Instant. */
  renameBase: (name: string) => string | null;
  /** Gives a survivor a new, free-text name. Returns a refusal reason, or null. */
  renameHuman: (humanId: HumanId, name: string) => string | null;
  /** Trades with the caravan at the base. Returns why not, or null. Instant. */
  tradeWithCaravan: (offer: TradeOffer) => string | null;
  /** Every survivor at the base puts what they carry of one category (or everything) into storage. Instant. */
  storeAllItems: (filter: StoreFilter) => void;
  /** A survivor uses one repair item (Whetstone, Ammo…) on a weapon of theirs. Instant. */
  repairWith: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor uses one skill item (Cookbook, First Aid Manual…): +1 to its skill. Instant. */
  study: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor equips the weapon at `stackIndex` of their inventory. Instant. */
  equipWeapon: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor uses one of a medicine stack in their inventory. Instant. */
  takeMedicine: (humanId: HumanId, stackIndex: number) => void;
  /** Cuts out a survivor's bite (see amputate in src/sim/infection). */
  amputate: (humanId: HumanId) => void;
  /** Puts an infected survivor down (see putDown in src/sim/infection). */
  putDown: (humanId: HumanId) => void;
  /** Sends a survivor away for good (see exileHuman in src/sim/exile.ts). */
  exileHuman: (humanId: HumanId) => void;
  /** A survivor eats or drinks one of a food stack in their inventory. Instant. */
  eat: (humanId: HumanId, stackIndex: number) => void;
  /** A survivor eats (hunger) or drinks (thirst) until full, soonest-to-spoil first. Returns why not, or null. Instant. */
  fillNeed: (humanId: HumanId, need: FillableNeed) => string | null;
  restoreAll: (humanId: HumanId) => string | null;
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
  /** Puts down every stack of an item a survivor carries, at a quiet location. Instant. */
  transferAll: (humanId: HumanId, item: ItemId) => void;
  /** Starts building a facility (uses its materials now; needs a builder to progress). */
  build: (facility: FacilityId) => void;
  /** Starts upgrading a built facility to its next level (half the materials and time). Returns why not, or null. */
  upgrade: (facility: FacilityId) => string | null;
  /** Starts repairing the damaged Static Defence (it then needs a builder). Returns why not, or null. */
  repairDefence: () => string | null;
  /** Starts demolishing a built facility (it then needs a builder). Returns why not, or null. Instant. */
  demolish: (facility: FacilityId) => string | null;
  /** Feeds fuel (Gas Cans) into the Generator; it can't be taken back. Returns why not, or null. Instant. */
  fuelGenerator: (quantity?: number) => string | null;
  /** Switches the Generator on or off. Returns why not, or null. Instant. */
  setGeneratorOn: (on: boolean) => string | null;
  /** Sets (or, with null, removes) a construction's one builder. Returns why not, or null. */
  setBuilder: (facility: FacilityId, humanId: HumanId | null) => string | null;
  /** Cancels a construction; its materials go back to the base. */
  cancelBuild: (facility: FacilityId) => void;
  /** Moves items from a base stack to a survivor at base. Instant. */
  takeFromBase: (stackIndex: number, humanId: HumanId, quantity: number) => void;
  /** Moves every base stack of an item to a survivor at base. Instant. */
  takeAllFromBase: (humanId: HumanId, item: ItemId) => void;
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
    /** The opening story pop-up has been read. */
    storyRead: boolean;
  } | null;
  /** Starts the new-run flow: pick a survivor from each round, then a starting package. */
  beginRecruitment: (seed?: string) => void;
  /** Dismisses the opening story, showing the first round of candidates. */
  dismissIntroStory: () => void;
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

const AUTO_REST_KEY = 'zss.autoRest';

/** The saved Auto-Rest setting (off if storage is unavailable). */
function readAutoRest(): boolean {
  try {
    return globalThis.localStorage?.getItem(AUTO_REST_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeAutoRest(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(AUTO_REST_KEY, String(on));
  } catch {
    // Storage blocked (private mode etc.): the setting lasts this session only.
  }
}

export const useGameStore = create<GameStore>()((set, get) =>
  journalActions(set, get, {
    game: placeholderGame,
    recruit: null,
    orders: [],
    rests: [],
    tactics: {},
    survivorPanel: null,
    gameOverOpen: true,
    saveNotice: null,
    autoRest: readAutoRest(),

    setAutoRest: (on) => {
      set({ autoRest: on });
      writeAutoRest(on);
    },

    setGameOverOpen: (open) => set({ gameOverOpen: open }),
    dismissStory: () => {
      const { game } = get();
      const next = readStory(game);
      if (next === game) return;
      set({ game: next });
      void saveGame(AUTOSAVE_SLOT, next);
    },
    answerRoad: (ending) => {
      const game = answerRoad(get().game, ending);
      set({ game, gameOverOpen: true });
      void saveGame(AUTOSAVE_SLOT, game);
    },
    answerStoryEvent: (choice) => {
      const game = answerStoryEvent(get().game, choice);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },
    closeStoryEvent: () => {
      const game = closeStoryEvent(get().game);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },
    dismissSaveNotice: () => set({ saveNotice: null }),

    assign: (humanId, locationId, kind) => {
      const { orders } = get();
      // Picking someone busy at the base takes them off their job first (the override).
      const game = takeOffJobs(get().game, humanId);
      const error = canAssign(game, humanId, locationId, kind, orders);
      // Going on a mission replaces any order to rest.
      if (!error) {
        const changed = game !== get().game;
        set((s) => ({
          game,
          orders: assignToOrders(s.orders, humanId, locationId, kind),
          rests: setRestOrder(s.rests, humanId, false),
        }));
        if (changed) void saveGame(AUTOSAVE_SLOT, game);
      }
      return error;
    },

    unassign: (humanId) => set((s) => ({ orders: unassignFromOrders(s.orders, humanId) })),

    setResting: (humanId, on) => {
      const error = on ? canRest(get().game, humanId) : null;
      if (error) return error;
      // Resting replaces any mission they were set up for.
      set((s) => ({
        rests: setRestOrder(s.rests, humanId, on),
        orders: on ? unassignFromOrders(s.orders, humanId) : s.orders,
      }));
      return null;
    },

    setTactic: (missionId, tactic) =>
      set((s) => ({ tactics: { ...s.tactics, [missionId]: tactic } })),

    loot: (locationId, stackIndex, humanId, quantity) => {
      const { state, alerted } = lootStack(get().game, locationId, stackIndex, humanId, quantity);
      set({ game: state });
      void saveGame(AUTOSAVE_SLOT, state);
      return alerted;
    },

    lootAll: (locationId, humanId, category) => {
      const game = lootAllOf(get().game, locationId, humanId, category);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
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

    answerRadioRecruit: (accept) => {
      const game = (accept ? acceptRadioRecruit : declineRadioRecruit)(get().game);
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

    attackNpc: (locationId) => {
      const game = attackNpc(get().game, locationId);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    startCooking: (humanId, ingredients) => {
      // Picking someone busy takes them off their other job first (the override).
      const freed = takeOffJobs(get().game, humanId);
      const error = canStartCooking(freed, humanId, ingredients);
      if (error) return error;
      const game = startCooking(freed, humanId, ingredients);
      // The cook stays at the base, so drop any mission they were set up for.
      set({
        game,
        orders: unassignFromOrders(get().orders, humanId),
        rests: setRestOrder(get().rests, humanId, false),
      });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    setTrainee: (humanId) => {
      // Picking someone busy takes them off their other job first (the override).
      const freed = humanId === null ? get().game : takeOffJobs(get().game, humanId);
      const error = humanId === null ? null : canTrain(freed, humanId);
      if (error) return error;
      const game = setTrainee(freed, humanId);
      // A trainee stays at the base: drop any mission or rest they were set up for.
      set((s) => ({
        game,
        orders: humanId ? unassignFromOrders(s.orders, humanId) : s.orders,
        rests: humanId ? setRestOrder(s.rests, humanId, false) : s.rests,
      }));
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    cancelCooking: () => {
      const game = cancelCooking(get().game);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    startCrafting: (humanId, item) => {
      // Picking someone busy takes them off their other job first (the override).
      const freed = takeOffJobs(get().game, humanId);
      const error = canStartCrafting(freed, humanId, item);
      if (error) return error;
      const game = startCrafting(freed, humanId, item);
      // The crafter stays at the base: drop any mission or rest they were set up for.
      set((s) => ({
        game,
        orders: unassignFromOrders(s.orders, humanId),
        rests: setRestOrder(s.rests, humanId, false),
      }));
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    assignCrafter: (humanId) => {
      const freed = takeOffJobs(get().game, humanId);
      const error = canAssignCrafter(freed, humanId);
      if (error) return error;
      const game = assignCrafter(freed, humanId);
      set((s) => ({
        game,
        orders: unassignFromOrders(s.orders, humanId),
        rests: setRestOrder(s.rests, humanId, false),
      }));
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    cancelCrafting: () => {
      const game = cancelCrafting(get().game);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    setColourTag: (humanId, tag) => {
      if (canSetColourTag(get().game, humanId, tag)) return;
      const game = setColourTag(get().game, humanId, tag);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    setThumbnail: (humanId, url) => {
      const error = canSetThumbnail(get().game, humanId, url);
      if (error) return error;
      const game = setThumbnail(get().game, humanId, url);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    removeThumbnail: (url) => {
      const error = canRemoveThumbnail(get().game, url);
      if (error) return error;
      const game = removeThumbnail(get().game, url);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    renameHuman: (humanId, name) => {
      const error = canRenameHuman(get().game, humanId, name);
      if (error) return error;
      const game = renameHuman(get().game, humanId, name);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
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

    storeAllItems: (filter) => {
      const game = storeAll(get().game, filter);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    repairWith: (humanId, stackIndex) => {
      const game = repairWeapon(get().game, humanId, stackIndex);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    study: (humanId, stackIndex) => {
      const game = applySkillItem(get().game, humanId, stackIndex);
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

    amputate: (humanId) => {
      const game = amputate(get().game, humanId);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    putDown: (humanId) => {
      const game = putDown(get().game, humanId);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    exileHuman: (humanId) => {
      const game = exileHuman(get().game, humanId);
      // They're gone: drop any mission or rest order set up for them.
      set({
        game,
        orders: unassignFromOrders(get().orders, humanId),
        rests: setRestOrder(get().rests, humanId, false),
      });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    eat: (humanId, stackIndex) => {
      const game = eatFood(get().game, humanId, stackIndex);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    restoreAll: (humanId) => {
      const error = canRestoreAll(get().game, humanId);
      if (error) return error;
      const game = restoreAll(get().game, humanId);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    fillNeed: (humanId, need) => {
      const error = canFillNeed(get().game, humanId, need);
      if (error) return error;
      const game = fillNeed(get().game, humanId, need);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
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

    transferAll: (humanId, item) => {
      const game = dropAllOf(get().game, humanId, item);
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

    demolish: (facility) => {
      const error = canDemolish(get().game, facility);
      if (error) return error;
      const game = startDemolition(get().game, facility);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    repairDefence: () => {
      const error = canRepairDefence(get().game);
      if (error) return error;
      const game = startDefenceRepair(get().game);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    fuelGenerator: (quantity = 1) => {
      const error = canFuelGenerator(get().game, quantity);
      if (error) return error;
      const game = fuelGenerator(get().game, quantity);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    setGeneratorOn: (on) => {
      const error = canSwitchGenerator(get().game);
      if (error) return error;
      const game = setGeneratorOn(get().game, on);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
      return null;
    },

    setBuilder: (facility, humanId) => {
      const { orders, rests } = get();
      // Picking someone busy takes them off their other job first (the override).
      const game = humanId === null ? get().game : takeOffJobs(get().game, humanId);
      const error = humanId === null ? null : canAssignBuilder(game, facility, humanId);
      if (error) return error;
      const next = assignBuilder(game, facility, humanId);
      // A builder stays at the base, so drop any mission they were set up for.
      set({
        game: next,
        orders: humanId ? unassignFromOrders(orders, humanId) : orders,
        rests: humanId ? setRestOrder(rests, humanId, false) : rests,
      });
      void saveGame(AUTOSAVE_SLOT, next);
      return null;
    },

    cancelBuild: (facility) => {
      const game = cancelConstruction(get().game, facility);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    takeAllFromBase: (humanId, item) => {
      const game = takeAllFromBase(get().game, humanId, item);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    takeFromBase: (stackIndex, humanId, quantity) => {
      const game = takeFromBase(get().game, stackIndex, humanId, quantity);
      set({ game });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    endTurn: () => {
      const { game, orders, tactics, autoRest } = get();
      const rests = autoRest ? withAutoRest(game, orders, get().rests) : get().rests;
      if (isGameOver(game)) return; // nothing more can happen once everyone has died or left
      const next = resolveTurn(game, orders, tactics, rests);
      // Anyone who levelled up this turn gets the level-up panel.
      const levelledUp = next.humans
        .filter((h) => h.stats.level > (game.humans.find((x) => x.id === h.id)?.stats.level ?? 0))
        .map((h) => h.id);
      set({
        game: next,
        orders: [],
        rests: [],
        tactics: {},
        ...(levelledUp.length > 0 ? { survivorPanel: { queue: levelledUp, levelUp: true } } : {}),
      });
      void saveGame(AUTOSAVE_SLOT, next);
    },

    startNewGame: (seed) => {
      const chosen = normalizeSeed(seed?.trim() ? seed : randomSeed());
      const game = newGame(chosen, undefined, startingPackageOffer(chosen)[0]);
      set({ game, orders: [], rests: [], tactics: {}, survivorPanel: null, gameOverOpen: true });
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
          storyRead: false,
        },
      });
    },

    dismissIntroStory: () => {
      const { recruit } = get();
      if (recruit) set({ recruit: { ...recruit, storyRead: true } });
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
        rests: [],
        tactics: {},
        survivorPanel: null,
        gameOverOpen: true,
      });
      void saveGame(AUTOSAVE_SLOT, game);
    },

    loadAutosave: async () => {
      // A save that can't be read (e.g. from an older build) is kept aside and
      // the backup is tried; either way the player is told, never left to
      // find an empty game with no explanation.
      const { state: saved, notice } = await loadAutosaveWithRecovery().catch(() => ({
        state: null,
        notice: null,
      }));
      if (notice) set({ saveNotice: notice });
      if (saved) {
        set({
          game: saved,
          orders: [],
          rests: [],
          tactics: {},
          survivorPanel: null,
          gameOverOpen: true,
        });
      } else if (get().game === placeholderGame && !get().recruit) {
        // First time playing (nothing saved, nothing started): recruit a group.
        get().beginRecruitment();
      }
    },
  }),
);

/** True once everyone has died, or left on the trucks: the UI disables every action button. */
export const useGameOver = () => useGameStore((s) => isGameOver(s.game));

/** The kept text of an autosave that couldn't be read, for the player to download. */
export { readUnreadableSave, type LoadNotice } from '@/persistence/db';
