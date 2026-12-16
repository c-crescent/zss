# Items and inventory

Item categories, stacks, weapons, repairs, moving items and carry weight.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Items** (`src/content/items/`): one file per category (`consumables.ts`,
  `materials.ts`, `weapons.ts`, `food.ts`, `vehicles.ts`, `medicine.ts`), joined
  into `ITEMS` by `items.ts`; the definition types are in `itemTypes.ts`.
  Every item is one category: consumable
  (skill items, the Gas Can and weapon repair supplies), material (what facilities
  are built from: exactly `CONSTRUCTION_MATERIALS`; each has a `findWeight`,
  5:3:1:1 for Wood, Components, Machine Parts, Electronic Parts, setting how
  often it comes up wherever materials are rolled),
  weapon (with a weapon type: melee, ranged or firearm, each linked to a
  skill), food (`restores` hunger, thirst or both: `{ hunger?, thirst? }`,
  at least one; spoils after `expiresInTurns`, or never if that's left out:
  the Water Bottle, whose stacks carry no `expiresAtTurn`, so all bottles
  stack together and the tooltip says "Never spoils"),
  vehicle (weight 0; a survivor can only have one), or medicine. Every item
  has a weight (kg) and a trade `value` ($). Weapons and vehicles have a
  max `durability`, weapons also `damage`; medicine has `heals` (trauma
  stacks per use) and optionally `findWeight` (default 1). Antibiotics and the
  Serum have `heals: 0` and treat or cure infection instead
  (`treatsInfection`, `curesInfection`: see [infection.md](infection.md)); they
  are never used automatically (`isHealingMedicine`, `needs.ts`); by hand they
  go through `canApplyMedicine` / `applyMedicine` (Antibiotics pause the
  countdown, the Serum cures; both refused unless the holder is infected). The
  Serum is `cacheOnly: 'fieldHospital'`. Antiseptic (`cleansWounds`) also
  tries to clean a fresh bite, by hand or when used on their own.
  `ItemDef` is a union by category, so TypeScript enforces the extra
  fields; narrow with `itemDef(id).category`.
- **Drinks:** food with `drink: true` (Water Bottle, Fruit Juice, Sparkling
  Water, Sports Drink, Jug of Rainwater, Iced Tea, Water Jug, Coconut Water,
  Carton of Milk, Protein Shake) is drunk rather than eaten: the log and
  the inventory button say so (`isDrink`).
- **Cooked-only meals:** Simple, Fine and Excellent Meal (food with
  `cookedOnly: true`) only come from cooking ([base.md](base.md)). Every
  random pool (location loot, caravan stock, base supplies, starting kits)
  draws from `FINDABLE_ITEM_IDS`, which leaves them out, and also the
  cache-only Serum (`cacheOnly`, a `CACHES` id).
- **Skill items** (`src/sim/consumables.ts`, instant): one consumable per
  skill, each worth $15, with `teaches: <skill>` (Self-Defence Manual:
  Unarmed, Close Combat Manual: Melee Weapons, Marathon Training Plan:
  Endurance, Reaction Drill Cards: Reflexes, Birdwatcher’s Field Guide:
  Awareness, Parkour Guide: Athletics, Cookbook: Cooking, Engineering
  Textbook: Engineering, First Aid Manual: Medicine, Archery Handbook: Ranged
  Weapons, Hunter’s Stalking Guide: Stealth, Gun Owner’s Manual: Firearms,
  Etiquette Guide: Charm, Haggling Handbook: Barter, Interrogation Manual:
  Intimidate). Clicking one in a survivor's own inventory ("Study …",
  anywhere, any time) uses it up and adds 1 trained point to that skill,
  logged ("Ann studied the Cookbook: +1 Cooking (now 23)."). `canApplySkillItem`
  refuses once the skill is at its limit (80 trained points or 100 in all).
  The only other consumables are the Gas Can and the three weapon supplies
  (Whetstone, Projectiles, Ammo); they're found wherever locations list
  consumables, weighted (`findWeight` 4 against 1 per skill item) to about
  half of the consumables found.
- **Catalogue size:** 15 weapons of each type (melee, ranged, firearm),
  10 vehicles, 11 medicines and 40 foods: 30 (15 for hunger, 7 for thirst,
  8 for both) plus 10 vegetables (10 hunger and 10 thirst each; the
  Garden's crops, also found like any food) (a content test checks the counts, and that
  every item name is unique). **Weapon prices** follow their total damage
  over their life: value ≈ damage × durability ×
  `WEAPON_TYPES[type].valuePerPoint` (melee 0.025, ranged 0.06, firearm
  0.1; a test allows 10% either way). Damage tops out around 75 (a unique) so that
  skill (up to 80) still matters in a fight score. **Damage curve:** average
  damage per tier (1 to 4, then unique) is melee and ranged 12 / 18 / 26 / 38 / ~53 and firearms
  24 / 32 / 41 / 51 / 66, so each step up is bigger than the last and a tier 1 weapon is
  usable; a test keeps every tier above the one below. **Weapon tiers**
  (`tier` on each weapon, `WEAPON_TIERS` in `weaponTiers.ts`): 1 (common,
  weak) to 5 (rarest, strongest); each weapon type has 6 / 4 / 3 / 2 in tiers
  1–4 (18 / 12 / 9 / 6 in all); **Tier 5 is unique** (`unique` on the
  tier; `UNIQUE_ITEM_IDS`): 9 weapons, 3 per type (melee: Heaven’s Will (Tonkin) 50/140,
  Galatine (Longsword) 48/180, Ame-no-Nuboko (Spear) 58/120; ranged: Sharkha (Bow) 49/90,
  Red Rain (Flamethrower) 54/85, Bird of Prey (Tomahawk) 59/70; firearms: Lyudmila (Sniper Rifle) 55/80,
  Post-Trauma (Diamondback DB 15) 68/120, 1st Amendment 75/90, damage/durability; a first draft
  to tune). Each turns up at most once a run: the moment a survivor loots one it goes
  into `GameState.uniquesLooted` (`recordLooted`, in `lootStack`) and leaves
  the pool for good, so putting it down or selling it never brings it back.
  One still lying in an Armory on the map is out of the pool too, but back
  in if that location is replaced unlooted (`unavailableUniques`,
  `src/sim/uniques.ts`). They're left out of `FINDABLE_ITEM_IDS` (never
  loot, caravan stock, base supplies, packages or kits; find weight 0),
  can't be crafted, and only an Armory holds them (see Special locations in
  [locations-and-missions.md](locations-and-missions.md)). The tier is
  named "Unique", and the tooltip's Tier reads "Unique". **Luck weapons:**
  a weapon's optional `luckBonus` is added to its wielder's Luck while it's
  equipped (not just carried), past the usual maximum of 20
  (`effectiveLuck`, `src/sim/humans/weapons.ts`). It counts everywhere
  Luck does: the group's average Luck (horde alerts, fleeing, recruiting),
  dodging, the cooking score and the Training Area's attribute chance.
  Heaven’s Will (Tonkin) gives +20. The survivor panel shows Luck with the
  bonus, in green (the tooltip names the weapon), and the weapon's tooltip
  has a Luck line. **Day weapons:** a weapon's optional
  `dayDamageMultiplier` multiplies its damage by day (`isDaytime`: the
  Dawn and Noon slots, ids `morning` and `afternoon`; Dusk and Dark don't count), via
  `damageAt` in `src/sim/humans/weapons.ts`. Galatine (Longsword) doubles:
  36 → 72 damage. It counts wherever damage does (the fight score, so
  horde fights and base defence), and since fights wear a weapon by the
  fight score it also wears twice as fast in daytime fights. Survivor
  inventories show the damage as it is right now; the tooltip has a "By
  day" line. **Self-mending weapons:** a weapon's optional
  `selfRepairPerTurn` is durability it gets back every turn, up to its
  maximum, wherever it is (carried, base storage, a location, the caravan,
  a survivor met there or waiting at the base): the `selfRepairWeapons`
  phase (`src/sim/selfRepair.ts`, after `bondTogether`, so after the turn's
  fights). A broken one mends too and is re-equipped if its owner has
  nothing else equipped. Ame-no-Nuboko (Spear) mends 20 a turn (of 120).
  The tooltip has a "Mends" line. **Skill weapons:** a weapon's optional
  `skillBonus` (e.g. `{ stealth: 40 }`) is added to its wielder's skills
  while it's equipped, up to the skill maximum of 100, not counting a trait's bonus (`effectiveSkill`),
  where the group's checks use them: Stealth against alerting a horde while
  looting (the group's average), and Charm and Intimidate with other
  survivors (the group's best). Sharkha (Bow) gives +40 Stealth, the 1st
  Amendment +40 Intimidate (so a survivor with it makes the group's
  chance of scaring off a hostile survivor much higher); the survivor's
  skill list shows the skill with it, in green, and the tooltip has a line
  per skill. **Age weapons:** a
  weapon's optional `ageDamageYears` gives +1 damage for every that many
  years of its wielder's age, rounded down (`damageAt`; survivors are 18–65
  and don't age, so Lyudmila (Sniper Rifle) gets +6 to +21 on its 38
  damage, 3 years per point: 44–59, about 51 at the average age; it's
  judged at that age against Tier 4, so its base stats alone are lower). It counts in the fight score, whose working
  shows "38 + 15 for age 45", and in the damage survivor inventories show;
  the tooltip has a "By age" line. **Trauma weapons:** a weapon's optional
  `damagePerTrauma` adds that much damage per point of its wielder's trauma
  (`damageFactors`); the Post-Trauma (Diamondback DB 15) adds 10 per point
  (47 base, so 67 at 2 trauma, 97 at 5), and the fight score's working
  shows "47 + 20 for trauma 2". The parts combine as base × daytime
  multiplier + the trauma bonus + the age bonus. The tooltip has a "By
  trauma" line. **Healing weapons:** a weapon's optional `healPerFight`
  restores that much health to its wielder, up to their maximum, every
  turn they fight with it (`healFromFighting`): each turn of a horde fight
  at a location (before the weapon wears, so a breaking weapon still heals
  once) and when they defend the base against an attack that gets past the
  walls to the defenders. Red Rain (Flamethrower) restores 10; each heal is
  logged ("Ann's Red Rain (Flamethrower) restored 10 health."). A
  survivor at full health gets nothing, and the tooltip has a "Heals" line.
  **Slow-needs weapons:** a weapon's optional `needsDrainMultiplier`
  slows its wielder's hunger and thirst while it's _equipped_ (not just
  carried): `needsDrain` in `src/sim/humans/weapons.ts`, used by
  `applyNeeds`. Bird of Prey (Tomahawk) is 0.5: half as fast, the heat
  wave's extra thirst included. Stats are whole numbers, so the saving is
  shared out over turns (7 thirst a turn costs 3, 4, 3, 4…; 1 hunger a
  turn costs 0, 1, 0, 1…): exactly half over time. The tooltip has a
  "Needs" line. Damage is read through `damageAt(def, { turn, age,
trauma })`; `damageContext(human, turn)` builds the context. Tier weights are
  shared within each weapon type (`weaponWeightByTier`), so among one
  type's weapons the tiers come up 4 : 3 : 2 : 1, and every weapon hits harder and lasts
  longer (damage × durability) than any of a lower tier of its type
  (content tests). Roughly: damage Tier 1 5–12 (firearms 12–22), Tier 2
  13–18 (firearms 27–32), Tier 3 20–25 (35–38), Tier 4 30–34 (40–45).
  Weapons rolled at random (location loot, caravans, the base's starting
  weapons, starting packages, every generated human's kit) are weighted
  by tier (`weaponFindWeight`, `src/sim/humans/weapons.ts`): 4 : 3 : 2 : 1
  for Tiers 1–4 however many each has, scaled so weapons as a whole are as
  likely as before.
  About 9 weapons a week across the 10 locations (weapon cap 4 a location,
  plus the type's weight): 3.5 / 2.7 / 1.9 / 0.9 by
  tier, averaging 19.8 damage (firearms 27.8). The tier shows in the item
  tooltip and sets the Workshop's crafting cost ([base.md](base.md)).
  **Vehicles are all
  cars** from fictional brands, differing only by body type (hatchback,
  sedans, station wagon, minivan, muscle car, crossover, SUV, pickup,
  jeep), which sets durability (90–200) and value; the type is in the
  name in brackets.
- **Starting items:** every generated human (survivors, candidates and
  NPCs) carries a kit (`startingKit()` in `generate.ts`, drawn last): one
  weapon for their best weapon skill (Melee/Ranged/Firearms, not Unarmed;
  ties in weapon order), equipped, any weapon of that type weighted by tier
  (4 : 3 : 2 : 1, so 1 in 10 starts with a Tier 4); one medicine; one food,
  each from the category's `startingItem` items (weapons ignore the flag).
  They keep it: `newGame()` no longer moves items to the base.
- **Inventory:** `Human.inventory` (and the base's and a location's items)
  is a list of stacks `{ item, quantity, expiresAtTurn?, durability? }`,
  quantity 1–99 (`ITEM_RULES`). Only identical items share a stack
  (`canMerge`): food by expiry turn (food that never spoils has none, so it
  always merges). Past 99, `addStack` starts a new
  stack with the rest (fills the non-full one first), so nothing is lost;
  only the base actually ends up with several (survivors and locations
  are kept to one per item by the checks below). **Weapons and vehicles never stack**
  (`neverStacks`): each is its own stack of 1 with its own durability, and
  the UI shows current/max durability (and damage, for weapons) in place
  of a count. Change inventories only
  through the helpers in `src/sim/humans/inventory.ts` (`addItem`,
  `addStack`, `takeFromStack`, `removeItem`). `spoilFood`
  (`src/sim/spoilage.ts`) removes expired food every turn (base storage is
  paused while refrigerated: a Kitchen with the power on, see
  [base.md](base.md)).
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
- **Repairing weapons and refuelling vehicles** (`src/sim/repair.ts`,
  instant): consumables with `repairs: { target, amount }`, where `target`
  is a weapon type or `'vehicle'` (Whetstone: melee, Projectiles: ranged,
  Ammo: firearms, 50 each: two uses mend any non-unique weapon of up to 100 durability from broken; Gas Can: vehicle, 40). A Gas Can clicked in a
  survivor's inventory ("Refuel with Gas Can") tops up their vehicle, even
  one at 0 durability, up to its max; disabled with no vehicle or a full
  one. Clicking a weapon supply in a survivor's inventory
  uses one item on their equipped weapon if it's that type and not full,
  else on the first weapon of that type in weapon order that isn't
  (`repairTarget`); with none, nothing happens and nothing is used
  (`canRepair` disables it). A repaired broken weapon is re-equipped if
  nothing else is. The Workshop crafts every weapon and these supplies
  (see Workshop crafting in [base.md](base.md)).
- **Moving items** (`src/sim/transfer.ts`, instant actions): a survivor puts
  down any amount of a stack where they are (`transferStack`; the base, or a
  location they're visiting; never while travelling, and never as a scout), and a survivor at base
  takes any amount from the base (`takeFromBase`). "Give all similar" / "Move all similar" (`takeAllFromBase`, `dropAllOf`) move every stack of one item at once, as much as fits. A move that would break a
  rule is refused, never partly done: `canReceive()` checks one vehicle,
  carry weight and the 99 stack cap; `canDrop()` checks a location's
  stack cap (the base overflows into a new stack, but refuses what won't fit
  its storage weight; see Storage in [base.md](base.md)). The UI asks these for the reason it shows. For stacks of more
  than one, the UI shows a slider + number box starting in the middle.
  `storeItems(state, humanId, filter)` moves what one survivor carries into
  the base's storage and `storeAll(state, filter)` does it for every survivor
  at the base at once, where `filter` is one item category (`material`,
  `weapon`, `food`, `medicine`, `consumable`, `vehicle`) or `'all'` for
  everything. The base panel's Inventory header has a **Store items…** menu
  (`StoreItemsButton`): **Everything** and each category, each showing how
  many items (`carriedAtBase`) it would move and greyed out, with the reason,
  when nobody at the base carries any or they won't all fit (all or nothing:
  `canStoreAll` / `canStoreItems`). A stored weapon is unequipped; if a
  survivor keeps another weapon it is equipped instead.
- **Encumbrance:** capacity = 5 + Strength (kg; only Strength counts); load =
  `carriedWeight()` (weight × quantity). Both are calculated, never stored.
  Its bar fills as load rises: yellow from 80% full, red only once over
  capacity (`loadTone` in `src/ui/barTone.ts`).
  **Over-encumbered** (`isOverEncumbered`: load above capacity, e.g. after
  a heavy-laden NPC joins): `tooHeavyToTravel()` stops them being sent on
  a mission (`canAssign`), and `partyTooHeavy()` stops their group leaving
  a location (`canLeave`) or fleeing (they fight instead). Resting and
  building at the base still work. The location panel's **Your group** list also shows each survivor's load against capacity (coloured like the bar) and the weight of each of their stacks (`ItemRow`'s `showWeight`), so the player can pick who takes an item. The UI shows their name in yellow (roster
  and the assign list, where it's disabled) and the bar red.
