# CLAUDE.md

Turn-based zombie-apocalypse survivor simulator that runs in the browser.
The player manages a group of survivors, their needs and resources, and
defends the base. TypeScript + React + Vite.

Read this file before making changes; keep it up to date when conventions change.

## Game design so far

- **Time:** each turn is one time slot: morning, afternoon, evening, night.
  Four turns make a day. `GameState.turnsElapsed` is the only stored value;
  day and slot are derived with `getClock()` (`src/sim/time.ts`).
  **The UI never shows turns:** durations are shown in hours (1 turn = 6
  hours, `HOURS_PER_TURN`), as days from 24 hours, via `duration()` in
  `src/ui/format.ts`. Data and sim code keep counting in turns.
- **Seeds (roguelike runs):** every new game has a public seed (e.g.
  `K7M2-QX9D`, or any text the player types). The same seed always gives
  the same run. See `src/sim/seed.ts`. It's shown in the header's cog menu
  (`GameMenu`, right of the clock), below New game; clicking it copies it.
  New game (`NewGameDialog`, controlled by the menu) asks for a seed, then
  asks to confirm abandoning the current run (skipped once the run is over).
  The clock shows an emoji beside each time slot (`SLOT_EMOJI` in
  `src/ui/labels.ts`).
- **Characters:** two kinds, humans and zombies (zombies not built yet).
  - Humans: data in `src/content/humans/` (attributes, skills, names,
    genders, occupations, and all limits in `rules.ts`). Model in
    `src/sim/humans/human.ts`, generation in `generate.ts`, calculated values
    such as max health in `formulas.ts` (all set by the designer).
  - **All statistic maximums are formulas**, each written once in
    `MAX_FORMULAS` (`src/sim/humans/formulas.ts`) together with its
    player-facing explanation (`formula`, `working`, `result`). The card's
    tooltips show these with the survivor's real numbers; a test evaluates
    each `working` string to make sure it matches `result`. Never hard-code a
    max; read it with `statMax(human, stat)`.
  - Health, stamina, hunger and thirst count **down** (max = fine; everyone
    starts full). Stress and trauma count **up** (0 = fine).
  - **Experience and levels** (`src/sim/humans/progression.ts`; numbers in
    `src/content/progression.ts`): every point of stamina spent while busy
    (fighting costs double: `fightingStaminaMultiplier`) is gained as
    experience (`gainExperience`, in `applyNeeds`). Every 100 XP is a level
    (extra carries over) worth 15 skill points (`skillPointsPerLevel`). `spendSkillPoints()` (instant)
    adds 1 trained point per skill point, up to `roomInSkill()` (max trained
    points = skill max 80 − attribute max 20 = 60). After any turn where someone levelled up, the
    store queues them in `survivorPanel` (`levelUp: true`) and the survivor
    panel opens for each in turn, with skill points at the top. Unspent
    points are kept and can be spent whenever the survivor's panel is opened.
  - **Survival** (`src/sim/needs.ts`; numbers in `src/content/survival.ts`).
    Turn phases, in order: `applyNeeds` (every turn −1 hunger, −7 thirst;
    busy survivors per `activityOf` — travelling, scouting, fighting,
    building — lose 5 stamina; resting ones, at base or visiting with no
    horde, gain 15 stamina and lose 1 stress; any stamina gain that would go
    over the cap eases 1 more stress, via `gainStamina`), then `lookAfterThemselves`
    (hunger or thirst at or below 20: eat/drink one item at a time until
    above 20, soonest-to-spoil first; trauma at max or health below 20: use
    medicine, lowest `heals` first, until trauma is below max and health is
    20+; each use also heals
    `medicineHealth()` = heals × 15 health; own inventory first, then the base's
    if at base). The player can also use medicine by hand: clicking a
    medicine's name in a survivor's inventory (`applyMedicine`,
    `src/sim/medicine.ts`, instant; same healing; refused with nothing to
    heal). Then `stressFromLowNeeds` (+1 stress if any of health,
    stamina, hunger or thirst is still below 20), then `removeDead`.
  - Bars turn yellow at 50% or less and red at 20% or less (`src/ui/barTone.ts`).
  - **Attributes** (1–20): Strength, Speed, Intelligence, Perception,
    Mental, each with exactly 3 skills (a content test checks), and Luck,
    with none. 15 skills in all (`src/content/humans/skills.ts`).
  - **Skill value = linked attribute + trained points**, capped at 80.
    `Human.trainedSkills` stores only the points (0–60; every skill starts
    at 0). New humans get boosts: each number in
    `HUMAN_RULES.skills.startingSpread` (15, 15, 10, 10, 5, 5) goes to a
    different random skill. Always read a skill through `skillValue()`,
    never `trainedSkills` directly, when you need its value.
  - **Occupations** (`src/content/humans/occupations.ts`) change starting
    attributes by a net **+3** (e.g. +2/+1, or four +1s and a −1). A content
    test enforces the total. `rollAttributes()` shares out
    `HUMAN_RULES.attributes.startingSpread` (15, 12, 10, 8, 5), shuffled,
    between the five attributes other than Luck; Luck is anything from 1 to 20. Then it adds the occupation's changes, keeping each within 1–20.
  - **Current formulas** (`MAX_FORMULAS`): Health = 50 + 2 × Strength,
    Hunger = 100 − 2 × Strength, Thirst = 100 − Strength, Stamina = 50 +
    Endurance, Carry = 5 + Strength (kg), Stress = 3 + ⌈Mental ÷ 5⌉,
    Trauma = 3 + ⌈Endurance ÷ 10⌉.
  - **Items** (`src/content/items/`): every item is one category: consumable
    (everyday supplies, including repair supplies), material (what facilities
    are built from: exactly `CONSTRUCTION_MATERIALS`),
    weapon (with a weapon type: melee, ranged or firearm, each linked to a
    skill), food (`restores` hunger, thirst or both: `{ hunger?, thirst? }`,
    at least one; spoils after `expiresInTurns`),
    vehicle (weight 0; a survivor can only have one), or medicine. Every item
    has a weight (kg) and a trade `value` ($). Weapons and vehicles have a
    max `durability`, weapons also `damage`; medicine has `heals` (trauma
    stacks per use).
    `ItemDef` is a union by category, so TypeScript enforces the extra
    fields; narrow with `itemDef(id).category`.
  - **Starting a run (recruitment):** `recruitCandidates(seed)` rolls 3
    rounds of 3 candidates (`HUMAN_RULES.recruitment`; ids `r1c1`…, own
    streams `survivors/r1c1`…, all different names). The player picks one per
    round in `RecruitPanel` (store `recruit`, `beginRecruitment`,
    `recruitSurvivor`; it can't be closed). After the last pick,
    `newGame(seed, picks)` → `startingGroup()` renames them h1–h3 in pick
    order and only then rolls their relationships. The New game dialog and a
    first launch with no save both start this flow; `startNewGame(seed)`
    skips it (default group: first candidate each round), mainly for tests.
  - **Starting items:** every generated human (survivors, candidates and
    NPCs) carries a kit (`startingKit()` in `generate.ts`, drawn last): one
    weapon for their best weapon skill (Melee/Ranged/Firearms, not Unarmed;
    ties in weapon order), equipped; one medicine; one food. Each comes from
    the category's `startingItem` items (any weapon of the type if none is).
    They keep it: `newGame()` no longer moves items to the base.
  - **Inventory:** `Human.inventory` (and the base's and a location's items)
    is a list of stacks `{ item, quantity, expiresAtTurn?, durability? }`,
    quantity 1–99 (`ITEM_RULES`). Only identical items share a stack
    (`canMerge`): food by expiry turn. Past 99, `addStack` starts a new
    stack with the rest (fills the non-full one first), so nothing is lost;
    only the base actually ends up with several (survivors and locations
    are kept to one per item by the checks below). **Weapons and vehicles never stack**
    (`neverStacks`): each is its own stack of 1 with its own durability, and
    the UI shows current/max durability (and damage, for weapons) in place
    of a count. Change inventories only
    through the helpers in `src/sim/humans/inventory.ts` (`addItem`,
    `addStack`, `takeFromStack`, `removeItem`). `spoilFood`
    (`src/sim/spoilage.ts`) removes expired food every turn.
  - **Equipped weapons** (`src/sim/humans/weapons.ts`, `src/sim/equip.ts`):
    `InventoryStack.equipped` marks the one weapon a survivor fights with.
    `ensureEquipped()` keeps it valid (one at most, never broken) and, with
    none equipped, equips the first usable weapon in weapon order
    (`compareWeapons`: firearms, ranged, melee; damage high to low; name).
    It runs whenever a survivor gains or loses items (taking from the base,
    looting, putting down, an NPC joining, a weapon breaking), so the first
    weapon received is equipped. `addStack` drops the flag, so a moved weapon
    is never equipped where it lands. `equipWeapon()` (instant; clicking a
    weapon's name in a survivor's inventory) switches; the equipped one shows
    a green (E), and survivor inventories show weapon damage as base + skill.
  - **Repairing weapons** (`src/sim/repair.ts`, instant): consumables with
    `repairs: { weaponType, amount }` (Whetstone: melee, Projectiles:
    ranged, Ammo: firearms; 25 each). Clicking one in a survivor's inventory
    uses one item on their equipped weapon if it's that type and not full,
    else on the first weapon of that type in weapon order that isn't
    (`repairTarget`); with none, nothing happens and nothing is used
    (`canRepair` disables it). A repaired broken weapon is re-equipped if
    nothing else is.
  - **Moving items** (`src/sim/transfer.ts`, instant actions): a survivor puts
    down any amount of a stack where they are (`transferStack`; the base, or a
    location they're visiting; never while travelling, and never as a scout), and a survivor at base
    takes any amount from the base (`takeFromBase`). A move that would break a
    rule is refused, never partly done: `canReceive()` checks one vehicle,
    carry weight and the 99 stack cap; `canDrop()` checks a location's
    stack cap (the base never refuses: it overflows into a new stack). The UI asks these for the reason it shows. For stacks of more
    than one, the UI shows a slider + number box starting in the middle.
    `storeMaterials()` moves every material a survivor carries into the
    base's storage at once (button under their inventory; only at the
    base).
  - **Base inventory:** `GameState.baseInventory`, rolled for a new run by
    `startingBaseInventory()` (`src/sim/base/supplies.ts`): random supplies
    (`BASE.startingItems`; no vehicles or materials; each item at most once)
    plus construction materials (`BASE_RULES.startingMaterials`).
- **Base** (`GameState.base`, `src/sim/base/`; numbers in
  `src/content/base/rules.ts`): survivor slots (start 10), fortification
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
  - **Encumbrance:** capacity = 5 + Strength (kg; only Strength counts); load =
    `carriedWeight()` (weight × quantity). Both are calculated, never stored.
    Its bar fills as load rises: yellow from 80% full, red only once over
    capacity (`loadTone` in `src/ui/barTone.ts`).
    **Over-encumbered** (`isOverEncumbered`: load above capacity, e.g. after
    a heavy-laden NPC joins): `tooHeavyToTravel()` stops them being sent on
    a mission (`canAssign`), and `partyTooHeavy()` stops their group leaving
    a location (`canLeave`) or fleeing (they fight instead). Resting and
    building at the base still work. The UI shows their name in yellow (roster
    and the assign list, where it's disabled) and the bar red.
  - **Relationships:** 0–100 points, one-way (A → B), each starting at a
    random 0–29 (own random stream per direction). At the end of each
    turn, survivors in the same place (`placeOf`: the base, a group
    travelling together, or the same location) gain +1 towards each other,
    both ways, up to 100 (`bondTogether`, `src/sim/bonds.ts`). Tiers
    (Distant, Acquaintance, Friend, Close Friend, Partners) are in
    `src/content/humans/relationships.ts`; read one with `relationshipTier()`.
    **Teamwork** (`teamwork()`, `src/sim/encounters/chances.ts`): on a visit,
    every relationship between group members adds its tier's `teamwork`
    (Distant 0 … Partners 4; a pair counts both ways) to the group fight score
    and flee target, and takes it off the alert chance.
  - Inventories are **displayed** (not stored) in this order
    (`src/ui/sortItems.ts`): firearms, ranged, melee (each by damage, highest
    first), medicine, food (restores both, then hunger only, then thirst only; each
    by amount restored, highest first), vehicles, consumables, materials; ties
    alphabetical. Sorted rows keep their stored `index`, which item actions
    must use.
  - Skills are displayed grouped by attribute order, then value (high to low),
    then name, filling each column top to bottom (`src/ui/sortSkills.ts`).
- **Locations:** the base (`BASE` in `src/content/locations/rules.ts`) is
  permanent; everyone not on a mission is there. There are always
  `LOCATION_RULES.count` (10) other locations. They last a week (7 days,
  `getClock().week`); on the first morning of each week the map is rerolled,
  keeping only locations a mission is still visiting (`refreshLocationsWeekly`
  in `src/sim/locations/daily.ts`). Each location has public details (name,
  distance 1–5 turns, item categories) and `hidden` details (zombie tier,
  items, maybe an NPC, and the "Signs of other survivors" line) that the UI
  only shows once
  `scouted`, which happens when the scouts get back to base (not when they
  finish scouting). Scouted locations show "(Scouted)" in `text-success`, or
  "(Empty)" in `text-warn` once they have no items left.
  Item categories are derived from the hidden items.
- **Layout:** the Base card sits at the top of the main area (permanent,
  always present), above the weekly locations list, shown active first
  (a mission is going to, at or coming back from them), then closest, then
  by name (display order only). Card borders match the label
  (green scouted, yellow empty), or blue while a group is visiting (`BORDER` in
  `LocationCard.tsx`); survivors are a side list of
  short rows (name, level, status, health/stamina/hunger/thirst as coloured
  numbers, and stress (amber) / trauma (red) pips), in Radix tabs: **Alive**
  (the default) and **Fallen** (the dead, from `GameState.fallen`). Clicking a row opens the
  **survivor panel** (`SurvivorPanel`, a `PopupPanel`) with everything else;
  it is also the level-up panel. The Base card on the board is a short
  summary (stats, material counts, who's home, facility slots, what's being
  built, item count);
  **Open base** opens the base panel (`BasePanel`) with the facilities
  (built, under construction, Build) and the inventory, each scrollable.
  Both show each material's count at a glance (`MaterialCounts`: icon from
  `MATERIAL_ICON` in `labels.ts`, total from `materialBreakdown()` = storage
  - carried by survivors at the base; the tooltip shows the split).
    Rule of thumb: long lists go in a panel, not on the main board. There is **no drag and
    drop**: survivors are assigned by clicking a location's + and picking from
    a list.
- **Missions** (`src/sim/missions/`): the player assigns survivors with a
  location's + during a turn; these are `MissionOrder`s held in the store
  (not saved) and passed to `resolveTurn(state, orders)`, which starts them.
  The turn they're sent counts as their first. Missions store only
  `startedAtTurn`; the phase (outbound, on site, return) comes from
  `missionProgress()`, and where a survivor is from `whereabouts()`.
  Durations are formulas in `MISSION_SCHEDULES` (`schedule.ts`): scouting is
  (distance − 1) + 1 + (distance − 1).
  `MISSION_KINDS[kind].maxSurvivors` caps a mission's size (scouting: 1,
  visiting: 4); `canAssign(..., orders)` and `startMissions` both enforce it.
  The + is removed when a location is scouted or the slot is full, and only
  disabled when the mission isn't possible right now; the tooltip explains.
- **Vehicles** (`src/sim/missions/vehicles.ts`; numbers in `VEHICLE_RULES`,
  `src/content/missions.ts`): each leg of a trip is decided as it starts
  (`Mission.outboundByVehicle` in `startMissions`; `returnByVehicle` by
  `planReturn`, called by `leaveLocation` or the `driveVehicles` phase).
  A group drives if someone has a vehicle with durability left and the
  vehicles' total durability is at least the group size (`drivingCheck`).
  A driven leg's travel turns are halved, rounded up (`travelTurns`, used
  by `missionSchedule`). Each turn of it (`driveVehicles`, right after
  `startMissions`) costs each vehicle 1 durability, plus 1 per person without
  one, from the highest-durability vehicle each time (`wearVehicles`), never
  below 0, so a group always loses as much as it has people (no skill
  changes it); a leg already under way finishes at its pace.
- **Visits** (`kind: 'visit'`): travel the full distance each way and stay on
  site (`onSite: null` in the schedule) until `leaveLocation()` (instant) or
  a successful flee sets `Mission.leftSiteAtTurn`. Arriving reveals the
  location. Nobody can join a visit once it's under way. While on site, the
  "Open location" button opens `LocationPanel` (a `PopupPanel`).
- **Looting and hordes** (`src/sim/encounters/`; numbers in
  `src/content/combat.ts` and the zombie tiers' `tier` / `stealthChance`):
  `lootStack()` (instant) moves items to a survivor on site, then rolls a
  d100 against `alertChance()` = (100% − tier stealth chance) − average
  Stealth. On an alert, `Mission.encounter = { threat: 50 × tier }`; looting
  and leaving are blocked. Each turn the player picks a `Tactic` per mission
  (store `tactics`, passed to `resolveTurn(state, orders, tactics)`; default
  fight). `resolveEncounters()` (turn phase): flee = d100 below
  `fleeTarget()` (average Reflexes + Athletics)
  escapes home; otherwise fight: threat −= `partyFightScore()` (each
  survivor's equipped weapon: damage + its skill, or bare hands = Unarmed +
  Strength with none equipped). Fighting wears each equipped weapon by its
  fight score; one with less left still hits at full strength, then breaks
  (0) and the next usable weapon is equipped (`wearWeapons`). Fighting
  bare-handed costs the fight score in health instead, never below 1;
  already at 1, it kills them (their blows still count); at 0 the horde is wiped
  out (zombies → none). Leftover threat is split evenly as damage: d100
  below `dodgeTarget()` (own Reflexes + own Luck) avoids it, Endurance reduces it, any damage adds 1 trauma.
  **Luck:** the group's checks (alert chance, flee target) also add
  the average Luck of everyone there (`groupLuck`); a dodge adds the
  survivor's own Luck. All rolls use the turn stream (`GameState.rng`), so they're repeatable.
- **Other survivors** (`src/sim/encounters/recruitNpc.ts`; numbers in
  `NPC_RULES`, `src/content/locations/npcs.ts`): a location's `npc` shows in
  the location panel during a visit. NPCs are rolled with `generateHuman`,
  so they carry their own starting items, with food dated from the week the
  location appears (`turn` argument). A friendly one offers to join
  (`acceptNpc`, or `declineNpc`); a neutral one can be asked once
  (`persuadeNpc`: d100 on the turn stream below `persuadeChance()` = the
  group's best Charm). Hostile ones never join, but can be scared off
  (`intimidateNpc`: d100 below `intimidateChance()` = best Intimidate).
  They leave either way; on a failed roll the location's zombie tier goes
  up one (`nextZombieTier`, capped at the top) and the horde is alerted at
  the new tier's threat. Turned down or refused
  sets `Npc.declined` (no more offers). Joining (`canRecruitNpc`: not during
  an alert, and only with a free base survivor slot) adds them to
  `GameState.humans` and the visit's `humanIds` (no party-size cap; they
  travel home with the group), keeping their id (`npc-<location>`) and
  inventory, and rolls relationships both ways (`relationships/<a>/<b>`
  streams).
- **Deaths** (`src/sim/deaths.ts`, turn phase `removeDead`): health, hunger
  or thirst at 0, or stress/trauma at max. Items stay where they died;
  they're recorded in `GameState.fallen`. Notable events go in
  `GameState.log` (`addLog`, last 100). The header shows the latest one,
  left of End turn (`HistoryLog`); its log icon opens the full history in a
  panel. A location's own events also show in its location panel.
- **Base events** (`src/sim/events/`; numbers in `EVENT_RULES`,
  `src/content/events.ts`): caravans, horde attacks and raids. The schedule
  is never stored: `eventsBetween(seed, from, to)` rolls it from the seed
  (streams `events/block<period>`, `events/raid/day<n>`). Each two-week
  period has one caravan (random turn, stays 3 days) and one horde attack
  (random turn at least a day clear of any caravan's stay); from day 15,
  each day has a 10% chance of a raid (dropped if within a day of a
  caravan's stay or a horde). `runEvents()` (start-of-turn phase, after the
  clock moves on) handles arrivals: a caravan sets `GameState.caravan`
  (goods from `caravanStock()`, stream `events/caravan/<turn>`) and leaves
  after its stay; a horde (50–150) or raid (10–50) hits the base: its
  strength comes off the base's own fortification first (that loss stays),
  then the defenders' fight scores take the rest (no lasting harm), then
  what's left wears their equipped weapons, spread evenly one point at a
  time. If what's left is more than those weapons can take (or nobody home
  has one), the base falls: every survivor joins `fallen` and the run is
  over. The player only learns of an event when it
  arrives, unless a Watchtower is built: then `upcomingEvents()` lists the
  next 6 turns (shown on the Base card and panel) and each is logged 6
  turns ahead. (Tests that play many turns give the base high fortification
  so an attack can't end the run mid-test.)
  **Trading** (`trade.ts`, instant; `TradePanel`, opened from the Base card
  or panel while a caravan is here): pick goods to buy and items to pay
  with (base storage and survivors at the base); `canTrade` needs what's
  paid (by item `value`) ≥ what's bought. Goods go to base storage, payment
  to the caravan.
- **Game over** (`src/sim/gameOver.ts`): once nobody is alive
  (`isGameOver`), every `can…` check returns `GAME_OVER_REASON` first
  (`gameOverBlock`), so all actions are refused and their buttons disabled
  with that reason; `cancelConstruction` and the store's `endTurn` do
  nothing. Buttons that don't ask a `can…` check (End turn, Build…, cancel,
  builder +/×, Take, Give) use `useGameOver()` from the store; a new action
  must do the same. `GameOverPanel` pops up (store `gameOverOpen`, reset for
  each new or loaded run); closing it leaves the board to look around, the
  header's Game over button reopens it, and Start a new run begins
  recruitment. Looking (opening panels) stays allowed.

## Commands

> **The developer starts and stops the dev server, not the AI.** Never run
> `npm run dev`, `vite` or `vite preview`, and never kill a running server.
> To check the UI, ask whether the dev server is running, or rely on tests.

- `npm run dev`: dev server at http://localhost:5173 (developer only)
- `npm run check`: typecheck + lint + format check + unit tests (the full suite).

> **AI: run only the tests relevant to a change** (e.g.
> `npx vitest run src/sim/encounters`), after updating them. Don't run the
> full suite (`npm test`, `npm run check`) unless the developer asks; they
> run it themselves.

- `npm test` / `npm run test:watch`: Vitest unit tests
- `npm run e2e`: Playwright browser tests. They start and stop their own throwaway
  server on port 5174 and never touch the dev server on 5173. **AI: don't run
  them unless the developer asks** (update them when needed, but leave running
  them to the developer).
- `npm run format`: apply Prettier

## Architecture: four layers, one direction

```
src/content/      Static game data (survivor traits, items, zombie types, ...). Plain objects, no logic.
src/sim/          Game rules. Pure TypeScript. Imports content only.
src/persistence/  IndexedDB save slots (Dexie). Imports sim.
src/store/        Zustand store: current GameState + UI-only state. Imports sim, persistence.
src/ui/           React components. Read from the store, call store actions.
```

Dependencies point **downward only**: ui → store → persistence/sim → content.
Never import from a higher layer. Code outside `src/sim` imports from `@/sim`
(the index), not from individual sim files.

### Rules for `src/sim` (enforced by ESLint)

- **Pure and deterministic.** No `Math.random` (use the `Rng` passed in, see
  `rng.ts`), no `Date.now`, no `window`/`document`/`fetch`, no React, Zustand or Dexie.
- **The whole game advances through `resolveTurn(state)`.** It returns a
  new state and never mutates its input (Immer `produce`).
- **Instant actions** that take no time (e.g. `transferStack`) are pure sim
  functions `(state, ...) → newState`, called by the store straight away.
  Anything that takes time (missions) is an order passed to `resolveTurn`.
- `GameState` (`state.ts`) is plain JSON-safe data: no classes, Maps, Dates or functions.
- Each game system (needs, scavenging, defence, ...) is a named phase function
  called from `runPhases` in `turn.ts`, in a fixed, readable order.
- Store facts, derive the rest: e.g. store `turnsElapsed`, never a separate day
  counter that could drift out of sync; store attributes, compute max health.

### Randomness and seeds

- Each random system gets **its own stream**:
  `createRng(deriveSeed(state.seed, STREAMS.<name>))`. Add a new entry to
  `STREAMS` in `seed.ts` for each new system; never reuse or rename one.
  Per-entity sub-streams (`survivors/h1`) keep entities independent.
- Turn-by-turn randomness uses the `turns` stream, whose position is saved in
  `GameState.rng`.
- Never change `deriveSeed()` or reorder the random draws in an existing
  generator without being asked: either one changes what every shared seed
  produces. `seed.test.ts` pins known hash values to catch this.
- The only place a seed is picked at random is `randomSeed()` in the store.

### Game rules never live in the UI or the store

If a component needs a derived value (day and time slot, food per day,
threat level), add a pure function to `src/sim` (see `getClock`), test it, and
call it from the component. The store only holds state and calls the sim.

## Common tasks

**Add game content** (an item, survivor trait, zombie type): define it as a
typed `as const satisfies Record<string, Def>` object in `src/content/`, so ids
are checked by TypeScript. Add a test that checks the numbers make sense.
Content files are meant to be hand-edited by the designer: keep a header
comment explaining the file, and keep them free of logic.

**Add a human attribute or skill:** add an entry to `attributes.ts` or
`skills.ts`. Generation, the save schema and the survivor card all loop over
the ids, so nothing else needs changing.

**Add a field to humans:** add it to `Human` (`human.ts`), `HumanSchema`
(`schema.ts`) and `generateHuman` (`generate.ts`). If the value is random, draw
it **after** the existing draws in `generateHuman` so existing seeds keep
their current survivors as far as possible.

**Add a new game system:** put its state in `GameState` (`state.ts`) and
`GameStateSchema` (`save.ts`), initialise it in `newGame.ts`, write its logic as
a phase function called from `runPhases` in `turn.ts`, and test it over many
turns. Export what the UI needs from `src/sim/index.ts`.

**Add player actions (orders):** when the first one is needed, add an `Action`
union type to `src/sim`, pass `actions` into `resolveTurn`, and keep queued
orders in the store until the player ends the turn.

**Change the shape of `GameState`, or what a new run starts with:** bump
`SAVE_VERSION` in `src/sim/save.ts` (and update `GameStateSchema` if the shape
changed). This matters even when the shape is unchanged: otherwise the
developer's old autosave keeps loading and a generation change looks broken.
Before release, older saves are simply rejected and a fresh run starts. Once
real players exist, also add a migration to `MIGRATIONS` and test loading an
old save.

## Testing conventions

- Tests sit next to the code: `foo.ts` → `foo.test.ts`.
- Sim tests run in Node. Test behaviour over many turns too, not just one step
  (e.g. play 50 turns and check determinism or invariants).
- UI tests need `// @vitest-environment jsdom` on the first line, plus
  `import 'fake-indexeddb/auto'` if the code touches saves.
- Query UI by role and visible text first; use `data-testid` only for values
  that have no good accessible name.
- `vitest/globals` is enabled: `describe`/`it`/`expect` need no import.

## Style

- Strict TypeScript, including `noUncheckedIndexedAccess`. Don't silence errors
  with `any`, `!` or `@ts-ignore`; fix the types.
- Use `import type` for type-only imports (lint enforces this).
- **Dark mode only**, with a calm, blueish palette. All colours are tokens in
  `@theme` in `src/index.css` (`bg-surface`, `bg-panel`, `bg-raised`,
  `border-line`, `text-ink`, `text-muted`, `text-faint`, `text-accent`,
  `text-success`, `text-warn`, `text-danger`, `bg-slot-*`, `bg-scrim`). Never use raw colours or Tailwind's
  stock palette (`blue-500`, `white`) in components; add a token instead. Text on
  an accent background uses `text-accent-ink`.
- Tailwind only finds complete class names in the source. Never build them by
  concatenation (`bg-slot-${slot}`); use a lookup map (see `TimeCounter.tsx`).
- Build accessible primitives (dialogs, tooltips, menus) on Radix UI.
- **Cursors match what an element does:** a base rule in `src/index.css`
  gives every clickable kind (buttons, menu items, tabs, radios, sliders)
  a pointer and anything disabled "not allowed"; tooltips-only text uses
  `cursor-help`. Use real buttons for clickables so they're covered.
- Small components, one per file in `src/ui/components/`. Player-facing names
  for game ids (e.g. `'night'` → "Night") live in `src/ui/labels.ts`.
- Comments explain _why_. Every module starts with a short note on what it owns
  where that isn't obvious.
