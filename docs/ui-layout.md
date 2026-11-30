# UI layout and display

How the board is laid out and how lists, bars and skills are shown.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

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
  plus carried by survivors at the base; the tooltip shows the split).
  Rule of thumb: long lists go in a panel, not on the main board. There is
  **no drag and drop**: survivors are assigned by clicking a location's + and
  picking from a list.
- Bars turn yellow at 50% or less and red at 20% or less (`src/ui/barTone.ts`).
- Inventories are **displayed** (not stored) in this order
  (`src/ui/sortItems.ts`): firearms, ranged, melee (each by damage, highest
  first), medicine, food (restores both, then hunger only, then thirst only; each
  by amount restored, highest first), vehicles, consumables, materials; ties
  alphabetical. Sorted rows keep their stored `index`, which item actions
  must use.
- Skills are displayed grouped by attribute order, then value (high to low),
  then name, filling each column top to bottom (`src/ui/sortSkills.ts`).
