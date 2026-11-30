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
  numbers, and stress (amber) / trauma (red) pips, plus a **Rest** toggle
  bottom right for an idle survivor somewhere safe: `RestButton`, outside the
  row's button), in Radix tabs: **Alive**
  (the default) and **Fallen** (the dead, from `GameState.fallen`). Clicking a row opens the
  **survivor panel** (`SurvivorPanel`, a `PopupPanel`) with everything else;
  it is also the level-up panel. The Base card on the board is a short
  summary (stats, material counts, who's home, facility slots, what's being
  built, item count);
  **Open base** opens the base panel (`BasePanel`) with the facilities
  (built, under construction, Build) and the inventory, each scrollable.
  The card and panel are titled with the base's name. In both, a pencil
  button beside the name (`RenameBase`; in the panel via `PopupPanel`'s
  `titleAction`) swaps the name for an inline form (input capped at 30
  characters, a character count, the refusal reason, Save/Cancel).
  Both show each material's count at a glance (`MaterialCounts`: icon from
  `MATERIAL_ICON` in `labels.ts`, total from `materialBreakdown()` = storage
  plus carried by survivors at the base; the tooltip shows the split).
  Rule of thumb: long lists go in a panel, not on the main board. There is
  **no drag and drop**: survivors are assigned by clicking a location's + and
  picking from a list.
- **Base panel sections:** Facilities, Fortifying and Cooking (left),
  Inventory (right). Cooking (`CookingSection`) asks for a Kitchen until
  one is built; then a Cook select (survivors at the base), Ingredient 1
  and Ingredient 2 (optional) selects of base-stored food with counts, a
  Cook button, and a hint line with the refusal reason or the Fine and
  Excellent meal chances. While someone cooks it shows who, what, the
  chances and Cancel. Survivor status reads "Cooking".
- **Colour tags:** each survivor row and the survivor panel's title have a
  chevron button by the name (`ColourTagPicker`): an empty outline until the
  player picks one of 20 colours from its popover grid (or **No tag** to
  clear). Once tagged, the filled chevron (`ColourTag`) also leads the name
  in lists where survivors are picked or shown (`SurvivorName`: assign
  menus and chips, fortify, builders, move/loot "who carries", the base's
  Home list, a visit's party, relationships). Colours are `--color-tag-*`
  tokens; class lookup in `src/ui/colourTagClass.ts`.
- Bars turn yellow at 50% or less and red at 20% or less (`src/ui/barTone.ts`).
- Inventories are **displayed** (not stored) in this order
  (`src/ui/sortItems.ts`): firearms, ranged, melee (each by damage, highest
  first), medicine, food (restores both, then hunger only, then thirst only; each
  by amount restored, highest first), vehicles, consumables, materials; ties
  alphabetical. Sorted rows keep their stored `index`, which item actions
  must use.
- Skills are displayed grouped by attribute order, then value (high to low),
  then name, filling each column top to bottom (`src/ui/sortSkills.ts`).
