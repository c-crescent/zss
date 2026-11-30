# Base

The base's storage, fortification, facilities and construction.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Base** (`GameState.base`, `src/sim/base/`; numbers in
  `src/content/base/rules.ts`): a `name`, survivor slots (start 10), fortification
  (start 0), finished `facilities`, and `construction` in progress.
  **Fortification** (`src/sim/base/fortify.ts`): the base defends with
  `totalFortification()` = its own score (`base.fortification`) + the fight
  score of everyone at the base. Any number of survivors at the base can be
  assigned to fortify (`setFortifying`, instant; a standing job like
  building, in `base.fortifierIds`; the base panel's Fortifying section):
  each adds `BASE_RULES.fortifyPerTurn` (30) to the base's own score every
  turn at home (`fortifyBase` phase). Fortifying is busy work, and
  fortifiers can't be sent out or build. 12 facilities (`src/content/base/facilities.ts`),
  each buildable once, into 10 facility slots (in-progress builds count).
  Building needs the facility's materials (Wood, Components, Machine Parts,
  Electronic Parts: resource items) at the base, from the base inventory and
  survivors at the base. `startBuilding()` is instant: it uses the materials
  (base first, then survivors in roster order) and records them in `spent`.
  A construction only progresses while exactly **one builder** is assigned
  (`assignBuilder`, instant) and at the base: `advanceConstruction()` (turn
  phase) adds 1 to `workDone` per turn and finishes it at `buildTime()` =
  `buildTurns − ⌊Engineering ÷ 5⌋`, minimum 1 (`BASE_RULES`). A survivor
  builds one thing at a time and can't be sent on missions while building
  (`canAssign` refuses). `cancelConstruction()` (instant; the UI asks first)
  returns everything in `spent` to the base inventory.
- **Name:** `base.name` starts as `BASE.name` ("Base",
  `src/content/locations/rules.ts`). `renameBase()` (instant,
  `src/sim/base/rename.ts`) trims it; `canRenameBase()` refuses an empty name,
  one over `BASE_RULES.maxNameLength` (30) characters after trimming, or any
  rename once the game is over. The name is used wherever the base is named:
  the Base card and panel titles, "At …" whereabouts, the place in death
  records and log lines, and item destinations.
- **Base inventory:** `GameState.baseInventory`, rolled for a new run by
  `startingBaseInventory()` (`src/sim/base/supplies.ts`): random supplies
  (`BASE.startingItems`; no vehicles or materials; each item at most once)
  plus construction materials (`BASE_RULES.startingMaterials`).
