# Locations and missions

The weekly map, sending survivors out, vehicles and visits.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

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
  **Distance and horde size:** the first locations of each map are
  guaranteed: one of every distance (1–5) and one of every horde size, the two
  independent of each other and shuffled by seed and week (`generateLocations`).
  The rest roll by weight: horde sizes by `ZOMBIE_TIERS[…].weight`, distances
  by `LOCATION_RULES.distanceWeights`. The weights drift with the week
  (`src/sim/locations/difficulty.ts`, `LOCATION_RULES.difficulty`): exactly as
  written at the tipping week (6); each week later overwhelming hordes and
  far locations are `growthPerWeek` (1.2) times likelier and none/near ones
  that much rarer (in proportion in between); earlier weeks the reverse. The
  guarantee needs at least 6 new locations in a map; kept locations don't
  count towards it.
  **Item weighting:** each of the 15 location types in `src/content/locations/locationTypes.ts`
  has a `categories` table of weights (item category → number; only the
  ratios within a type matter; leave a category out for never). Consumables
  (fuel, weapon supplies, skill items) are weighted up where they belong
  (Military Outpost and School 6, Gas Station, Garage and Sporting Goods
  Store 5, Police Station 4), and every type has some;
  materials are heaviest at the Hardware Store (12), Warehouse (10), Garage
  (6) and Farm (5). Per week across the 10 locations that's about 45
  materials, 25 food, 15 medicine, 7 weapons, 19 consumables (9 skill
  items, 2.5 each of Gas Cans, Whetstones, Projectiles, Ammo) and 1.4
  vehicles. A location
  picks `LOCATION_RULES.categories` of them without replacement, weighted,
  then for each rolls a total of 1 up to `categoryMax()` items, each a
  random item of that category (so spread over item types and stacks;
  `rollItems`, `src/sim/locations/generate.ts`). Materials aren't equally
  likely: each is picked by its `findWeight` (`materials.ts`), Wood 5 :
  Components 3 : Machine Parts 1 : Electronic Parts 1, roughly what
  facilities use. Consumables too: the Gas Can, Whetstone, Projectiles and
  Ammo have `findWeight` 4 and each skill item the default 1, so supplies
  are about half (16/31) of the consumables found. Every other category's
  items are equally likely (caravans weight their goods the same way, see [events.md](events.md)). The maximum is the
  category's `maxPerLocation` (`src/content/items/categories.ts`: food 4,
  material 20, medicine 4, weapon 2, consumable 2, vehicle 1) plus the type's
  weight for it, so a Supermarket has up to 4 + 11 = 15 food and a Pharmacy
  up to 4 + 2 = 6; vehicles have `weightRaisesMax: false` and stay at 1.
  Edit the numbers by hand to rebalance; changing them changes what every
  existing seed generates.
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
  "Open location" button opens `LocationPanel` (a `PopupPanel`).
