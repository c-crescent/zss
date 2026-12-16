# Locations and missions

The weekly map, sending survivors out, vehicles and visits.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Locations:** the base (`BASE` in `src/content/locations/rules.ts`) is
  permanent; everyone not on a mission is there. There are always
  `LOCATION_RULES.count` (10) other normal locations, each on its own timer
  (`refreshLocations`, a start-of-turn phase in `src/sim/locations/refresh.ts`).
  Every turn a mission is going to, at or coming back from a location sets
  its `touchedAtTurn` to now. A location with no mission is replaced when
  it's empty (`isEmpty`: no items and no other survivor), so an emptied one
  goes as soon as the last group is home from it, never while anyone is still
  on the way back; or when it has been untouched for
  `LOCATION_RULES.refreshAfterDays` (3 days, `REFRESH_TURNS`; a new location
  starts counting from the turn it appears). Its sheet shows the time left
  (`turnsUntilRefresh`, null while a mission has it), and the board too in its last day. The replacement
  takes the old one's place in the list; its id is `w<week>-<n>`, where n is
  `GameState.locationsMade` (normal locations made this run, starting with
  the first 10) and it rolls on `locations/week<week>/<n>`, with food dated
  from the turn it appears (`generateReplacement`). Each location has public details (name,
  distance 1–5 turns, item categories) and `hidden` details (zombie tier,
  items, maybe an NPC, horde traits (see [encounters.md](encounters.md)), and the "Signs of other survivors" line) that the UI
  only shows once
  `scouted`, which happens when the scouts get back to base (not when they
  finish scouting). Scouted locations show "(Scouted)" in `text-success`, or
  "(Empty)" in `text-warn` once they're empty (no items, no survivor).
  Item categories are derived from the hidden items.
  **Distance and horde size:** the map's normal locations always hold one of
  every distance (1–5) and one of every horde size. The starting ten are
  guaranteed them, the two independent of each other and shuffled by seed
  (`generateLocations`). A replacement takes a distance and a horde size the
  map lacks once the old one is gone (one of the missing ones, picked on
  `locations/week<week>/<n>/guaranteed`), and otherwise rolls them; special
  locations don't count. Rolled ones go by weight: horde sizes by `ZOMBIE_TIERS[…].weight`, distances
  by `LOCATION_RULES.distanceWeights`. The weights drift with the week
  (`src/sim/locations/difficulty.ts`, `LOCATION_RULES.difficulty`): exactly as
  written at the tipping week (6); each week later overwhelming hordes and
  far locations are `growthPerWeek` (1.35) times likelier and none/near ones
  that much rarer (in proportion in between); earlier weeks the reverse (the
  week of the turn the location appears).
  **Loot by danger:** the more dangerous the location, the more it holds. Each category's total is scaled by the horde tier's `loot` (`ZOMBIE_TIERS`: None 0.55, Few 0.75, Moderate 0.95, Many 1.15, Excessive 1.35, Overwhelming 1.55; vehicles aren't scaled), a fraction of an item becoming one more by chance and never fewer than 1. A location with None holds about 6.6 items on average and an Overwhelming one about 18; the average over all locations stays about 11.7. The horde tier is rolled before the items (`generateLocation`), so a seed's locations changed. The maximums below are for a tier with `loot` 1; the most is the maximum times the tier's `loot`, rounded up.
  **Item weighting:** each of the 15 location types in `src/content/locations/locationTypes.ts`
  has a `categories` table of weights (item category → number; only the
  ratios within a type matter; leave a category out for never). Consumables
  (fuel, weapon supplies, skill items) are weighted up where they belong
  (Military Outpost and School 6, Gas Station, Garage and Sporting Goods
  Store 5, Police Station 4), and every type has some;
  materials are heaviest at the Hardware Store (12), Warehouse (10), Garage
  (6) and Farm (5). Per week across the 10 locations that's about 45
  materials, 25 food, 15 medicine, 9 weapons, 22 consumables (9 skill
  items, about 4.5 Gas Cans and 2.5 each of Whetstones, Projectiles, Ammo) and 1.4
  vehicles. A location
  picks `LOCATION_RULES.categories` of them without replacement, weighted,
  then for each rolls a total of 1 up to `categoryMax()` items, each a
  random item of that category (so spread over item types and stacks;
  `rollItems`, `src/sim/locations/generate.ts`). Materials aren't equally
  likely: each is picked by its `findWeight` (`materials.ts`), Wood 5 :
  Components 3 : Machine Parts 1 : Electronic Parts 1, roughly what
  facilities use. Consumables too: the Gas Can has `findWeight` 7.7, Whetstone, Projectiles and
  Ammo 5.2 each and each skill item the default 1. Gas Cans are found twice as
  often as before (the Generator burns about 3.5 a week, more than the map held)
  and the others at about their old rate: the consumable maximum went from 2 to
  3 (about 15% more consumables), and the Gas Can's weight took all of that and more. Every other category's
  items are equally likely (caravans weight their goods the same way, see [events.md](events.md)). The maximum is the
  category's `maxPerLocation` (`src/content/items/categories.ts`: food 4,
  material 20, medicine 4, weapon 4, consumable 3, vehicle 1) plus the type's
  weight for it, so a Supermarket has up to 4 + 11 = 15 food and a Pharmacy
  up to 4 + 2 = 6; vehicles have `weightRaisesMax: false` and stay at 1.
  Edit the numbers by hand to rebalance; changing them changes what every
  existing seed generates.
- **Special locations** (`src/sim/locations/special.ts`; rules and caches in
  `src/content/locations/special.ts`): big caches of one kind of item, on
  top of the 10 normal locations. From week 2, the first morning of each week has a 50%
  chance (`special/week<n>` stream: the chance, the cache, the distance,
  the horde, the amount, then each item) of one, id `w<week>-special`. It's
  3–5 turns away and has Many, Excessive or Overwhelming zombies (both by
  the week's usual weights above those floors), so never another survivor,
  and is replaced on the same timer as the others (untouched or empty), but
  by nothing: it's extra to the 10 normal locations. Until scouted it's called "Unknown Place" (numbered if
  one is already on the map), with `type` null and its item categories
  shown as "Unknown" (`shownCategories`); scouting, or arriving on a visit,
  runs `revealLocation`: scouted, and renamed after its cache (log lines
  written before keep "Unknown Place"). Caches, one picked at random:
  Builders’ Depot (60–100 materials, 5:3:1:1), Armory (8–12 weapons, Tiers
  2–4 at 40:30:20 within each type, never Tier 1; then one roll
  (`uniqueChance`, scaling with how many uniques are left: 50% with all 9,
  down in a straight line to 10% with one, and 10% with none) that one of
  them is a unique Tier 5 instead, picked from
  those not looted this run nor lying elsewhere on the map
  (`unavailableUniques`), or a random Tier 4 weapon once none are left;
  never more than one), Field Hospital (15–25 medicine, one of them always a Serum, `CacheDef.guaranteed`),
  Ration Depot (30–50 food), Supply Bunker (20–30 Gas Cans and weapon
  supplies) and Abandoned Library (8–12 skill items). Its card has a violet
  border (`border-special`, `--color-special`) before and after scouting;
  visiting (blue) and an alerted horde (red) still show over it.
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
- **Picked-clean locations** (`isDepleted(location)`, `src/sim/locations`):
  scouted with no items left, shown "(Empty)". `canSendMission` refuses new
  scouting and visits there ("There is nothing left at …": the + is disabled
  with that tooltip, and `startMissions` skips such an order); a trip already
  there carries on and can leave. The board lists them last once no mission is
  going to, at or coming back from them (`sortLocations`).
- **Sharp-eyed scouts** (`src/sim/missions/awareness.ts`; `SCOUT_RULES`,
  `src/content/missions.ts`; `MISSION_KINDS.scout.skill` is Awareness, so the
  scout picker lists the best first): when a scouting mission finishes
  (`advanceMissions`), the scout rolls a d100 against their Awareness score
  (success: roll ≤ score). The first success picks one random item at the
  location, never a vehicle and never a stack already at 99, and adds 1 to
  its stack; each further success in a row adds 1 more to that same stack, up
  to 10 in a row (`maxSuccesses`); the first miss stops it. It is logged on
  the location ("…spotted more than expected… +3 Cookbook"). The rolls use their
  own stream, `awareness/<mission id>`, so the turn stream is untouched.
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
  changes it); a leg already under way finishes at its pace. A Gas Can
  restores 40 durability to its carrier's vehicle (see [items.md](items.md)).
  A group coming home with more vehicles than the base has parking for
  leaves the extra behind (see Parking in [base.md](base.md)).
- **Visits** (`kind: 'visit'`): travel the full distance each way and stay on
  site (`onSite: null` in the schedule) until `leaveLocation()` (instant) or
  a successful flee sets `Mission.leftSiteAtTurn`. Arriving reveals the
  location. Nobody can join a visit once it's under way. While on site, the
  click anywhere on the card (outside its controls) opens `LocationPanel` (a
  `PopupPanel`). A card nobody is visiting opens `LocationOverview` instead
  (read-only: what is known, and what happened there). There is no Open
  button; an alert still shows on the card as a red "Horde alerted!" or "Under attack!" message.
