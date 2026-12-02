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
  stacks per use).
  `ItemDef` is a union by category, so TypeScript enforces the extra
  fields; narrow with `itemDef(id).category`.
- **Drinks:** food with `drink: true` (Water Bottle, Fruit Juice, Sparkling
  Water, Sports Drink, Jug of Rainwater, Iced Tea, Water Jug, Coconut Water,
  Carton of Milk, Protein Shake) is drunk rather than eaten: the log and
  the inventory button say so (`isDrink`).
- **Cooked-only meals:** Simple, Fine and Excellent Meal (food with
  `cookedOnly: true`) only come from cooking ([base.md](base.md)). Every
  random pool (location loot, caravan stock, base supplies, starting kits)
  draws from `FINDABLE_ITEM_IDS`, which leaves them out.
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
  10 vehicles, 10 medicines and 40 foods: 30 (15 for hunger, 7 for thirst,
  8 for both) plus 10 vegetables (10 hunger and 10 thirst each; the
  Garden's crops, also found like any food) (a content test checks the counts, and that
  every item name is unique). **Weapon prices** follow their total damage
  over their life: value ≈ damage × durability ×
  `WEAPON_TYPES[type].valuePerPoint` (melee 0.025, ranged 0.06, firearm
  0.1; a test allows 10% either way). Damage tops out around 45 so that
  skill (up to 80) still matters in a fight score. **Weapon tiers**
  (`tier` on each weapon, `WEAPON_TIERS` in `weaponTiers.ts`): 1 (common,
  weak) to 5 (rarest, strongest); each weapon type has 6 / 4 / 3 / 2 in tiers
  1–4 (18 / 12 / 9 / 6 in all) and none yet in Tier 5 (find weight 0.5, a
  Workshop recipe of 5 Wood, 8 Components, 6 Machine Parts, 4 Electronic
  Parts and 5 turns; a tier with no weapons is never rolled and doesn't
  shift the others' 4 : 3 : 2 : 1), and every weapon hits harder and lasts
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
  paused while refrigerated: Kitchen level 2 with the power on, see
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
  Ammo: firearms, 25 each; Gas Can: vehicle, 40). A Gas Can clicked in a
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
  takes any amount from the base (`takeFromBase`). A move that would break a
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
  building at the base still work. The UI shows their name in yellow (roster
  and the assign list, where it's disabled) and the bar red.
