# Base

The base's storage, fortification, facilities, construction, cooking and crafting.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Base** (`GameState.base`, `src/sim/base/`; numbers in
  `src/content/base/rules.ts`): a `name`, survivor slots (start 10), the
  Static Defence's points (`staticDefence`, start 0), finished `facilities`,
  and `construction` in progress.
  **Fortification** (`src/sim/base/fortify.ts`): the base defends with
  `totalFortification()` = its Static Defence (`base.staticDefence`) + the
  fight score of everyone at the base; nothing else adds to it (there is no
  Fortify job any more). 13 facilities (`src/content/base/facilities.ts`),
  each buildable once (a facility with `disabled: true` in `FacilityDef`
  would be listed but refused by `canBuild`; none is now), into 10 facility slots (in-progress builds count). Some need another
  facility built first (`FACILITY_BUILD_NEEDS`: the Workshop needs a
  Generator; `canBuild` refuses "Building the Workshop needs a Generator
  first.").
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
- **Facility levels and upgrades** (the Clinic, the Kitchen,
  the Sleeping Area, the Training Area, the Watchtower, the Well, the Latrine & Showers, the Workshop, the Dining Area and the Generator have `maxLevel` 2, the Garden 3, the Storage Area 5, the Static Defence 10;
  every facility has an upgrade). Some upgrades need another facility built first
  (`FACILITY_UPGRADE_NEEDS`: the Kitchen, the Watchtower, the Workshop and the Latrine & Showers need a
  Generator; `canUpgrade` refuses "Upgrading the Kitchen needs a Generator
  first."). `FacilityDef.maxLevel`
  (default 1); `base.levels` holds each finished facility's level (1 when
  built, or from a starting package); `facilityLevel()` is 0 if not built.
  `startUpgrade()` (instant; `canUpgrade` refuses if not built, at max level,
  already under way, or short of materials) adds a construction with
  `toLevel` = level + 1. It costs the facility's materials ÷
  `BASE_RULES.upgradeDivisor` (2), rounded up (`constructionCost`), and its
  build time ÷ 2, rounded up, before Engineering (`baseBuildTurns`,
  `buildTime(facility, builder, toLevel)`). It needs one builder like any
  construction, doesn't take a facility slot, keeps working while upgraded,
  and on finishing raises `levels[facility]` (not `builtAtTurn`).
  Cancelling refunds what it used. New builds are constructions with
  `toLevel` 1. In the base panel, `UpgradeButton` shows "Lv n/max" and an **Upgrade**
  button beside facilities with more than one level; the built-facilities list shows one facility per row. The **Build a facility** dialog (two columns) shows a built facility with a next level shows "Built · Lv n/max", the upgrade's cost and time, and an **Upgrade** button (same `canUpgrade` rules, reason shown beside it).
- **Demolition** (`src/sim/base/demolition.ts`; share in
  `BASE_RULES.demolishRefundShare`): any built facility can be taken down.
  `startDemolition()` (instant; `canDemolish` needs it built and nothing
  else under way on it: an upgrade, repair or demolition) adds a
  construction with `demolish: true` (`toLevel` = current level, `spent`
  empty, no facility slot). It needs one builder at the base like any
  construction and takes as long as building the facility the first time
  (`constructionTime()`: level-1 build turns, not the upgrade's), less
  ⌊Engineering ÷ 5⌋, minimum 1. The facility keeps working, and keeps its
  slot, until it's down. When it finishes (`advanceDemolition` phase, right
  after `advanceConstruction`) the facility is removed (`facilities`,
  `levels`, `builtAtTurn`), its slot is free, and 50% of everything it cost
  (the build plus every upgrade up to its level, each material rounded down;
  `demolitionRefund()`) goes into base storage, even over the limit,
  logged. What it was doing ends with it: the Static Defence's points go to
  0, the Kitchen's meal in the pot and the Training Area's trainee are
  dropped, the Workshop's job returns its materials. Cancelling loses only
  the work done. UI: a small × beside each built facility (`DemolishButton`,
  with a confirm showing the time and the materials recovered); the job
  shows like any construction ("Kitchen · demolishing", builder status
  "Demolishing Kitchen"). `SAVE_VERSION` 78.
- **Static Defence** (`src/sim/base/staticDefence.ts`; numbers in
  `FACILITY_EFFECTS.staticDefence`): the base's own fortification. Cost 15
  Wood + 10 Components, 8 turns (upgrades half, like any facility), max
  level 10. Each level built or upgraded adds 100 points
  (`pointsPerLevel`) to `base.staticDefence`, at full strength; full
  strength is `staticDefenceMax()` = level × 100. Attacks take their
  strength off it first (see [events.md](events.md)) and the loss stays.
  **Repair** stands in for upgrading while it's damaged (`canUpgrade`
  refuses: "Repair the Static Defence first."): `startDefenceRepair()`
  (instant; `canRepairDefence` needs it built, damaged, not already being
  upgraded or repaired, and 1 of each construction material) adds a
  construction with `repair: true` (`toLevel` = current level, `spent`
  empty, no facility slot). It needs one builder at the base like any
  construction; each turn the `repairStaticDefence` phase (right after
  `advanceConstruction`) restores `repairablePoints()` = up to 100
  (`repairPerTurn`), what's missing, and what the materials allow, using
  only Wood and Components (`repairMaterials`, 0.25 each: 1 per 40
  points), each rounded up, so a full turn of 100 takes 3 Wood and 3
  Components, and never Machine or Electronic Parts (`repairCost`;
  `repairablePoints` goes as far as the scarcest material pays for; the
  Repair tooltip lists a full turn's cost; base storage first, then survivors
  at the base). With no materials left the repair **ends** at the next
  turn (logged, warn: "… stopped repairing the Static Defence: out of
  materials") instead of sitting in the queue: before this, a stalled
  repair held the build queue about half the time in the balance runs.
  While it's short, `repairStalledBy()` names what's missing and the repair job reads "Waiting:
  needs … more at the base" (the base card: "waiting for materials")
  instead of a time left. A survivor who leaves carrying the last of a
  material stalls it until they're back. Back at full it ends (logged).
  Cancelling keeps what was repaired; materials used are gone. In the
  base panel the facility shows "Lv n/10 · points/max" and, while
  damaged, a **Repair** button instead of Upgrade; the repair job shows as
  "Static Defence · repairing" with time left at full pace. A builder's
  status reads "Repairing Static Defence".
- **Training Area** (`src/sim/base/training.ts`; numbers in
  `FACILITY_EFFECTS.trainingArea`; max level 2). One survivor at the base
  at a time can train (`setTrainee`, instant; a standing job in
  `base.traineeId`; `canTrain` needs the facility built and refuses anyone
  away, building or cooking, and a second trainee). The trainee can't be
  sent out, build, cook or rest (those checks say "is training"); a dead
  trainee is taken off. Activity `training`: busy work at 3×
  (`staminaMultiplier`) the busy stamina a turn (15), earning 2×
  (`experienceMultiplier`) the experience per point spent: 6× a normal busy
  turn's experience (`applyNeeds`; only the stamina they have left counts).
  **Level 2:** the `finishTraining` phase (right after `applyNeeds`), for a
  trainee who trained this turn, rolls a d100 on the turn stream against
  `attributeChance()` = 5% + 0.5 × Luck (`luckEffectiveness`); under it, a
  random attribute not at its maximum (20) goes up by 1, logged ("…'s
  training paid off: +1 Strength (now 13)."). The base panel's Training
  section (`TrainingSection`) asks for a Training Area until one is built,
  then a Trainee select (survivors at the base free to train, each option showing "· Lv n · xp/needed XP"), or who's
  training, the attribute chance at level 2, and Stop. Survivor status
  reads "Training".
- **Radio tower** (`src/sim/base/radio.ts`; numbers in
  `FACILITY_EFFECTS.watchtower`): Watchtower level 2 (the upgrade needs a
  Generator). It works only while the base has electricity
  (`radioWorking`). The `radioCall` phase (just before `runGenerator`, so
  a turn that starts powered counts): each turn it works, with nobody
  already waiting, room at the base, and no horde attack or raid hitting
  the base that turn (`attackAt`, `events/schedule.ts`; then no roll is
  made at all), the `radio/turn<n>` stream rolls a 3% chance
  (`recruitChance`: about one recruit every 8 days); on a hit the same stream generates a friendly survivor
  (`generateHuman`, id `radio-<turn>`, food dated that turn) who waits at
  the base in `GameState.radioRecruit` (logged). They wait until answered:
  `acceptRadioRecruit` (instant; `canAcceptRadioRecruit` needs room at the
  base) adds them to the group with relationships rolled both ways
  (`relationships/<a>/<b>` streams, like any recruit), then +5
  (`relationshipBonus`) both ways with everyone at the base at that moment
  (not those away), capped at 100; `declineRadioRecruit` turns them away.
  Both are logged. The offer shows on the Base card and in the base panel
  (`RadioRecruitOffer`: who, Welcome / Turn away).
- **Parking** (`src/sim/base/parking.ts`): the base has room for
  `parkingCapacity()` = `BASE_RULES.startingParkingSpaces` (3) + 2
  (`FACILITY_EFFECTS.logistics.parkingSpacesPerLevel`) per **Storage Area** level
  (max 5: 5, 7, 9, 11, 13; there is no separate Parking Area since
  `SAVE_VERSION` 95, when old saves' Parking Area levels became Storage Area levels). Parked = `vehiclesAtBase()`: vehicles in base storage
  plus those carried by survivors at the base (broken ones too). Shown as
  "Parking n/max" on the Base card and in the base panel's subtitle.
  With no room: `canTrade` refuses a caravan trade that would leave more
  vehicles at the base than spaces (vehicles paid with count as freed), and
  the `parkReturningVehicles` phase (right after `advanceMissions`, which
  returns who came home) keeps a returning group's vehicles up to the
  spaces left, best durability first (roster order on a tie), and removes
  the rest, logging each (warn): "No parking space at Base: Ann had to leave
  the Family Sedan behind." Nothing else checks parking (a run can start
  over it, e.g. a starting package); it only blocks buying and arriving.
- **Name:** `base.name` starts as `BASE.name` ("Base",
  `src/content/locations/rules.ts`). `renameBase()` (instant,
  `src/sim/base/rename.ts`) trims it; `canRenameBase()` refuses an empty name,
  one over `BASE_RULES.maxNameLength` (30) characters after trimming, or any
  rename once the game is over. The name is used wherever the base is named:
  the Base card and panel titles, "At …" whereabouts, the place in death
  records and log lines, and item destinations.
- **Storage** (`src/sim/storage.ts`): base storage holds
  `storageCapacity()` = `BASE_RULES.storageCapacityKg` (1000 kg) + 200 kg
  (`FACILITY_EFFECTS.logistics.storageKgPerLevel`) per **Storage Area**
  level (facility id `logistics`, max level 5: up to 2000 kg; each level also
  adds parking spaces, see Parking). Stored =
  `storedWeight()`: weight × quantity of everything in `baseInventory`
  except vehicles (they need parking instead). Shown as "Storage n/max kg"
  on the Base card and in the base panel's subtitle. Refused with "Base
  storage is full: room for N kg more (of M kg)." when it won't fit:
  dropping items at the base (`canDrop`), storing materials
  (`canStoreItems`, `canStoreAll`: all or nothing, for a category or everything), and caravan
  purchases (`canTrade`: bought weight minus what's paid from storage). The
  Well and Garden produce nothing while there's no room (the Garden still
  rolls its crop, so later rolls don't shift). What can't be refused still
  goes in, even over the limit: a dead survivor's belongings, materials
  refunded by a cancelled build, a cooked meal.
- **Base inventory:** `GameState.baseInventory`, rolled for a new run by
  `startingBaseInventory()` (`src/sim/base/supplies.ts`; numbers in
  `BASE_STARTING_SUPPLIES`, `src/content/base/starting.ts`): 3 different
  weapons, 3 medicines, 3 foods that mainly restore hunger (hunger ≥ thirst)
  and 3 that mainly restore thirst, 1 of each, all findable items (never
  meals); then 60 units of construction materials, at least 10 of each and
  the rest spread one unit at a time at random, weighted by each material's
  `findWeight` (5:3:1:1, so about 20 Wood, 16 Components, 12 of each Parts;
  `base/materials` stream). Packages' extra materials are spread the same
  way (with no minimum).
- **Starting packages** (`STARTING_PACKAGES`, same file): after recruiting
  the group the player picks one package (see [humans.md](humans.md)).
  `startingPackageOffer(seed)` picks 3 of the 10 for each seed (`packages`
  stream); `rollStartingPackage(seed, id, baseItems, takenNames)` rolls its
  contents from `packages/<id>`, picking random items the base doesn't
  already have where it can, so the recruit screen shows exactly what each
  one holds. Scout: two random cars, 6 Gas Cans, 8 different foods, 3
  weapons. Visionary (key `builder`): 25 more materials spread at random,
  Watchtower already built. Wilderness: 6 different weapons, 8 medicines, 6
  foods, 2 each of Whetstone, Projectiles and Ammo, a First Aid Manual,
  Birdwatcher’s Field Guide and Hunter’s Stalking Guide. Helping hand: one
  more random survivor (stream `survivors/extra1`; joins as h4, with
  relationships). Chef: Kitchen and Dining Area already built, 8 Simple, 6
  Fine and 3 Excellent Meals, 3 different foods, 20 more materials.
  Fortress: Static Defence level 1 built and at full strength (100), 4
  weapons, 2 each of Ammo, Projectiles and Whetstones. Green Thumb: a level 2
  Garden built, 3 different vegetables. Salt of the Earth: a level 2 Well
  built, 25 Water Bottles, 10 more materials. Lab Site: Generator and Clinic
  built, 10 Gas Cans, 6 medicines, 2 weapons. Warehouse: Storage Area
  (with 2 parking spaces), 40 more materials. A package's `facilityLevels` sets a level above 1
  (`StartingPackage.levels`: Garden and Well start at 2). All package names
  are Title Case. The packages are balanced against Helping Hand, not by what
  they cost: see "Starting packages" in [balance.md](balance.md).
  `newGame(seed, picks, package)` applies it; without a package the base has
  only its own supplies.
- **Cooking** (`src/sim/base/cooking.ts`; rules in `src/content/cooking.ts`):
  needs the Kitchen. One survivor at the base at a time can cook
  (`startCooking`, instant; `base.cooking = { cookId, ingredients }`; the base
  panel's Cooking section), with 1–2 food items from base storage (the same
  item twice uses 2; cooked meals can't be ingredients). The cook is busy
  (activity `cooking`) and can't be sent out, build or fortify;
  `cancelCooking` frees them and uses nothing. At the end of the turn
  (`cookMeals` phase, after `fortifyBase`) the ingredients are used up and a
  **Simple Meal** (hunger 30, thirst 40) goes into base storage. Only a meal
  with 2 ingredients (`ingredientsForExtraMeal`; `rollsForExtraMeal`) can
  make more: the cook rolls a d100 (turns stream) against their cooking score
  = Cooking skill + their own Luck (`cookingScore`; no bonus for the second
  ingredient): under a third of it (`criticalDivisor`) adds an **Excellent
  Meal** (100/100), otherwise under it a **Fine Meal** (60/80), so an
  Excellent Meal is about half as likely as a Fine one (score 60: Excellent
  on 1–19, Fine on 20–59). With 1 ingredient there's no roll (and no draw
  from the turn stream).
  It's logged and the cook is unassigned. If the cook or an ingredient is
  gone by then, nothing is cooked or used. Meals spoil after 18 turns (4.5
  days) and are `cookedOnly`: never found (see [items.md](items.md)).
  **Meal relief** (`FoodItemDef.relief`; `applyFoodRelief`, `eat.ts`): eaten,
  by hand or on their own, a meal also restores stamina and eases stress
  (`gainStamina`, so a stamina overflow eases 1 more stress; stress never
  below 0): Simple Meal 0 and 0, Fine Meal +15 stamina and −1 stress, Excellent
  Meal +40 and −2. At a base with a Dining Area the stamina is 20% higher,
  rounded, and the stress eased 20% higher, rounded up (`foodRelief`), so
  a Fine Meal eases 2 there. By hand, a survivor can eat a
  meal for the relief alone (`canEatFood`). Trade values: Simple 8, Fine 19,
  Excellent 38.
  **Kitchen stress relief** (a passive effect: nobody has to cook): any food
  that fills hunger, eaten at the base, eases `mealStressPerLevel` (1) stress
  per Kitchen level (`foodRelief`'s `feeds`; drinks and food eaten away get
  none; it adds to a meal's own relief, and the Dining Area's multiplier then
  applies to the total). **Refrigeration** (`refrigerationLevel` 1: any
  Kitchen; it was level 2 until `SAVE_VERSION` 95 — the Kitchen's level 2,
  which still needs a Generator to upgrade, now doubles the stress relief):
  while the base has electricity (`isRefrigerated`, `src/sim/spoilage.ts`),
  food in base storage doesn't spoil. Each turn `spoilFood` pushes every
  base stack's spoil-by turn back by one, so the time it has left holds
  still and runs on once the power goes. Food survivors carry isn't
  protected.
- **Workshop crafting** (`src/sim/base/crafting.ts`; Workshop max level 2, the **Forge**, whose
  upgrade needs a Generator like the Kitchen's: from level 2 every craft takes 1 turn less, never
  under 1, and supplies come out ×1.5, rounded; `recipeFor(item, level)`, `craftTime(item,
crafter, level)`, `workshopLevel(state)`, `FACILITY_EFFECTS.workshop`; recipes in
  `WORKSHOP_RULES`, `src/content/workshop.ts`): needs the Workshop (which
  needs a Generator to build; no power needed to craft). One job at a time,
  `base.crafting = { crafterId, item, workDone, spent }`. **Weapons:** every
  weapon can be crafted, at its tier's cost (`tier` on the weapon, see
  Weapon tiers in [items.md](items.md); `WORKSHOP_RULES.weaponTiers`):
  Tier 1 1 Machine Parts, 1 turn; Tier 2 2 Machine Parts, 1 Electronic
  Parts, 2 turns; Tier 3 3 Machine Parts, 2 Electronic Parts, 3 turns; Tier 4
  4 Machine Parts, 3 Electronic Parts, 4 turns. **Supplies**, 1 turn each:
  Whetstone cheap (1 Machine Parts, makes 4), Projectiles medium (2 Machine
  Parts, makes 4), Ammo expensive (2 Machine Parts, 1 Electronic Parts, makes
  6). Crafting uses **only Machine and Electronic Parts** (since `SAVE_VERSION` 95):
  the Wood and Components that building and repairing need are never spent on
  it (the audit in [balance.md](balance.md) found crafting cost the base its
  defence). `startCrafting` (instant; `canStartCrafting` needs the Workshop, no
  job already, a crafter at the base who isn't building, cooking or training,
  and the materials) uses the materials like a build (base first, then
  survivors at the base) and records them in `spent`; `cancelCrafting`
  returns them to base storage. The crafter is busy (activity `crafting`)
  and can't be sent out, build, cook, train or rest. The `advanceCrafting`
  phase (right after `cookMeals`) adds 1 to `workDone` per turn; at
  `craftTime()` = turns − ⌊Engineering ÷ 5⌋, minimum 1, the item goes into
  base storage at full durability (even over the storage limit), logged
  ("Ann crafted a Crowbar at the Workshop."), and the crafter is free. If the
  crafter dies or is picked for another job, `crafterId` becomes null and the
  job waits, work kept, until `assignCrafter` puts someone on it. UI: the
  base panel's Workshop section shows the job (crafter, time left, Cancel, or
  a crafter picker when nobody's on it) or a **Craft…** button opening the
  crafting popup (`WorkshopDialog`): materials at the base, the weapon tiers
  (each with its cost and time) and Supplies as pickable cards, a Crafter
  select (free survivors first, best Engineering first) and Craft. Survivor
  status reads "Crafting Crowbar · 6 hours left".
- **Facility effects** (`src/sim/base/facilityEffects.ts`; numbers in
  `FACILITY_EFFECTS`, `src/content/base/facilities.ts`). `base.builtAtTurn`
  records when each facility was finished (turn 0 for a starting package's).
  **Sleeping Area** (max level 2): survivors resting at the base regain
  twice the stamina (`restStamina`, used by `applyNeeds`); at level 2, 20%
  more again (rounded: 36 instead of 30) and 1 stress eased each rest
  (`restExtraStressRelief`). Resting eases no stress by itself or by overflowing
  stamina; only this and the Latrine & Showers do. Idle survivors get none of it.
  **Latrine & Showers** (id `latrine`, max level
  2; `FACILITY_EFFECTS.latrine`): survivors resting at the base ease 1 stress
  (added in `restExtraStressRelief`, on top of the Sleeping Area's),
  and compost brings the Garden's first harvest 2 days sooner (in
  `gardenFirstHarvestTurn`, worked out each turn, so building it later still
  helps; if that moves the harvest into the past the garden just starts
  giving, without the first-harvest log line). Level 2 needs a Generator to
  upgrade and works only while the base has electricity: **hot showers**
  (`src/sim/base/showers.ts`, phase `takeShowers` right after `applyNeeds`).
  Automatic, no order: each survivor resting at the base with trauma, who
  hasn't showered in 8 turns (`base.showeredAtTurn`, pruned of survivors
  who are gone), eases 1 trauma and uses 1 Water Bottle from base storage;
  with no water there, no shower (logged when it happens). **Dining Area** (max level 2): food eaten at the
  base restores 20% more hunger and thirst, rounded (`foodRestores`, used by
  `lookAfterThemselves`). **Level 2, the Mess Hall:** whenever a survivor
  eats or drinks at the base (on their own, by `eatFood` or `fillNeed`; every
  item counts), they gain `bondPerMeal` (1) relationship towards each other
  survivor at the base, one way (`bondOverMeal`, `bonds.ts`, hooked into
  `eatWhile` and `eatFood`; the same trait effects as the per-turn bond
  apply). It builds teamwork, and also grief when someone is lost. **Garden:** from 5 days after it's finished
  (`gardenFirstHarvestTurn`), the `growGarden` phase (after `cookMeals`)
  adds random vegetables (one of 10, `FACILITY_EFFECTS.garden.crops`;
  turn stream) to base storage at `cropsPer100Turns` (20, 50, 80 for levels 1
  to 3), whole ones evenly spread (`gardenCropsThisTurn`: the difference
  between running totals, never more than one a turn): 0.8, 2 and 3.2 a day.
  A vegetable restores 10 hunger and a survivor loses 4 a day, so the levels
  feed **2, 5 and 8 survivors** (they spoil in 7 days, so a surplus is
  wasted). Only the first harvest is logged. **Well:** the `drawWater` phase (after `growGarden`) adds a Water
  Bottle (40 thirst; max level 2, one more per level) to base storage three turns in four
  (it runs dry one turn in every `FACILITY_EFFECTS.well.dryEvery`, 4: turns 3, 7, 11…) from the turn it's finished
  (not logged), and one more every turn it rains or storms (see [weather.md](weather.md)). The Garden's tooltip in the base panel shows the time to the
  first harvest, then "Harvesting". **Clinic** (max level 2): medicine used
  at the base (by hand or on their own, `medicineEffect` in `needs.ts`)
  heals 25% more health (`FACILITY_EFFECTS.clinic`, rounded) and the best
  Medicine skill among all survivors at the base counts instead of the
  user's own; at level 2 it also heals 1 more trauma. **Resting at the
  base** also heals `restHealth` (3) health, and from level 2 eases
  `restTrauma` (1) trauma (`restRecovery`, `applyNeeds`; not while feverish
  or critical from an infection). No effect away from the base. **Generator** (`src/sim/base/generator.ts`; max level 2): the costliest
  facility to build (6 Wood, 8 Components, 12 Machine Parts, 10 Electronic
  Parts, 14 turns: over twice the average materials, nearly twice the
  average time). It supplies electricity to the whole base while it runs
  (`hasElectricity`, `generatorStatus`: none / off / empty / running):
  built, switched on, and fuelled. A storm knocks the power out while it lasts, and a cold snap burns 1.5× the fuel (see [weather.md](weather.md)). `base.generator = { on, fuelTurns }`
  (on, 0 at the start of a run). `fuelGenerator(state, n)` (instant;
  `canFuelGenerator` needs it built and n Gas Cans at the base, taken from
  storage first, then survivors at the base) adds 2 days (8 turns,
  `FACILITY_EFFECTS.generator.daysPerFuel`) per Gas Can, or 3 days (12 turns,
  `efficientDaysPerFuel`) at **level 2, the efficient engine** (`turnsPerFuel(state)`; fuel
  already in isn't changed by the upgrade); fuel can't be
  taken back out. `setGeneratorOn` switches it (off keeps its fuel). The
  `runGenerator` phase (after `drawWater`) uses 1 turn of fuel each turn
  it runs, and logs running dry. In the base panel, beside the Generator:
  fuel left ("2 days of fuel", "No fuel", "· off"), **+ Gas Can** and an
  **On/Off** toggle. "Power On/Off" on the Base card (tooltip: fuel left,
  or why it's off) and in the base panel's subtitle, with a lit light bulb
  (`LightBulbIcon`, warn colour) beside "On" while it runs.
