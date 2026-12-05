# UI layout and display

How the board is laid out and how lists, bars and skills are shown.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Layout:** the Base card sits at the top of the main area (permanent,
  always present), above the weekly locations list, shown active first
  (a mission is going to, at or coming back from them), then those with
  something left before those picked clean (scouted, empty, nobody there
  any more, `isDepleted`), then closest, then by name (display order only). Card borders match the label
  (green scouted, yellow empty), or blue while a group is visiting (`BORDER` in
  `LocationCard.tsx`); survivors are a side list of
  short rows (name, level, status, health/stamina/hunger/thirst as coloured
  numbers, the equipped weapon (`CardWeapon`: name in its tier colour and
  durability left, or "Bare-handed"), the status tag (resting has its own
  soft teal, `rest`, so it stands out from plain idle), and stress (amber) / trauma (red) pips, plus a **Rest** toggle
  bottom right for an idle survivor somewhere safe: `RestButton`). The row's
  button fills the card from behind (`absolute inset-0`) and the content sits
  on top with `pointer-events-none`, so controls in it (colour tag, Rest, the
  hunger/thirst numbers) are real buttons that turn clicks back on. **Hunger
  and thirst are clickable** on the row (`QuickStats`) and as bars in the panel
  (`StatBar`'s `action`): "Eat until full" / "Drink until full" (`fillNeed`, see
  survival.md); disabled with the reason as the tooltip when there's nothing
  to do. Under the numbers a thin **LOAD** bar shows encumbrance (weight carried / capacity, coloured like the panel's bar: yellow from 80%, red over). Rows sit under an **Alive (n)** heading, with **Fallen (n)** (the dead,
  from `GameState.fallen`) as a collapsible category below the living (a Radix
  accordion, closed until opened; not a tab). Clicking a row opens the
  **survivor panel** (`SurvivorPanel`, a `PopupPanel`) with everything else;
  it is also the level-up panel. The Base card on the board is a short
  summary (stats, material counts, who's home, facility slots, what's being
  built, item count);
  a click anywhere on the card outside its controls (there is no button) opens the base panel (`BasePanel`) with the facilities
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
- **Base panel sections:** Facilities, Cooking and Training (left),
  Inventory (right). Cooking (`CookingSection`) asks for a Kitchen until
  one is built; then a Cook select (survivors at the base), Ingredient 1
  and Ingredient 2 (optional) selects of base-stored food with counts, a
  Cook button, and a hint line with the refusal reason or the Fine and
  Excellent meal chances. While someone cooks it shows who, what, the
  chances and Cancel. Survivor status reads "Cooking".
- **Survivor pickers** (the mission + menus, a construction's builder, the cook,
  the trainee): `sortForJob()` (`src/sim/jobs.ts`) lists **free** survivors
  first (`isFree`: idle at the base, not set up for a mission and not ordered to rest this turn; a survivor ordered to rest is marked with the same asterisk, tooltip "Resting", and picking them cancels the rest),
  and, if the job uses a skill, the highest skill first (builder:
  Engineering; cook: Cooking; a mission kind can name one in
  `MissionKindDef.skill`, none do yet); ties keep the roster order. A survivor
  who isn't free gets an asterisk (`BusyMark`, or ` *` in a native select) but
  can still be picked as an **override**: the store takes them off what they
  were doing first (`takeOffJobs`: builder, cook or trainee; a mission order
  is moved as before), then runs the usual checks. Survivors away on a
  mission aren't offered (they can't be reached). The base's own `can…`
  checks stay strict (they refuse someone busy); only the store's actions
  `assign`, `setBuilder`, `startCooking` and `setTrainee` free them first.
- **Turn banner:** `TurnBanner` drops in from the top for 3 seconds when the clock advances by one turn (not on load or new game); no motion with reduced-motion.
- **Stepping between survivors:** the survivor panel has ‹ › arrows beside it (`PopupPanel`'s `stepper`) and the Left/Right keys do the same, wrapping around the roster. Off during a level-up queue; keys are ignored in text fields, sliders and menus, or while another dialog is open.
- **Renaming survivors:** the survivor panel's title has a pencil, directly
  to the right of the name (`RenameSurvivor`, like the base's), that swaps the name for a form with a
  character count and the reason a name is refused; the name is free text.
- **Exiling a survivor:** the survivor panel's footer has an **Exile** button
  (`ExileSurvivor`, danger outline), disabled with the reason in a tooltip for
  the last survivor and once the game is over. It asks first in a Radix dialog
  ("Exile {name}?"): they leave for good, their belongings stay where they are,
  it can't be undone, and it names who will be shaken and by how much
  (`exileGrief`), or says nobody else was close. Confirming exiles them and
  closes the panel (the next queued level-up survivor, if any, opens).
- **Colour tags:** each survivor row has a chevron button by the name, and
  the survivor panel's title has it to the LEFT of the name (`titleLead` of
  `PopupPanel`), with the pencil on the right (`ColourTagPicker`, tooltip
  "Customise survivor"): an empty outline until the
  player picks one of 20 colours from its popover grid (or **No tag** to
  clear). Once tagged, the filled chevron (`ColourTag`) also leads the name
  in lists where survivors are picked or shown (`SurvivorName`: assign
  menus and chips, builders, move/loot "who carries", the base's
  Home list, a visit's party, relationships). Colours are `--color-tag-*`
  tokens; class lookup in `src/ui/colourTagClass.ts`.
  The same popover also holds the survivor's **picture** (see
  [humans.md](humans.md)): the saved pictures to reuse, **Choose picture…**
  (a local image file, shrunk to 32×32) and **No picture**. A picture
  replaces the chevron (never both): it is the menu's button in the card and
  panel title (32px in the panel, 16px on cards: `THUMBNAIL_RULES.size` and
  `smallSize`), and leads the name (16px) in `SurvivorName` lists instead of the
  colour tag (the tag is kept, and shows again once the picture is cleared).
  Hovering a saved picture shows a × that deletes it from the library, for
  every survivor using it.
- Bars turn yellow at 50% or less and red at 20% or less (`src/ui/barTone.ts`).
- **Infection** ([infection.md](infection.md)), shown only while a survivor is infected:
  - The **infection bar** (`InfectionBar`, `survivors/`) is the sickly-green `--color-infection`
    token (`bg-infection`, `text-infection`), counts up like stress and trauma (empty at the bite,
    full at turning), and is exempt from `barTone`: it never turns yellow or red. Urgency is in
    the **stage chip** (`InfectionChip`: Bitten, Feverish, Critical, in warning text, danger for
    Critical, with the time left) and two tick marks at a third and two thirds, never colour
    alone. Paused by Antibiotics it is striped, dimmed and the chip says "paused". It is a
    `role="progressbar"` labelled "Infection: Feverish, about 1 day 18 hours left"; the tooltip
    (or the title, on a card) has the working ("5 of 12 turns elapsed (42%), Feverish; 7 turns, …;
    paused 0 of 24"). Wording is in `src/ui/infectionText.ts`.
  - It is on the **survivor card** (under the pips, tooltip off because the card is a button) and
    at the top of the **survivor panel**'s left column in an **Infection** section (`InfectionSection`):
    where the bite is, the bar, and **Clean wound** (uses an Antiseptic they carry), **Amputate**
    and **Put down**. Each says why it is disabled in a tooltip and all are disabled when the game
    is over; Amputate and Put down ask first in a Radix dialog (Amputate shows the price and, without
    a Clinic, the odds and the miss; Put down names who will be shaken and by how much).
    Antibiotics and the Serum are used from the inventory like any medicine.
  - **Items:** the medicine tooltip says "Treats infection" (Antiseptic, Antibiotics) or "Cures
    infection" (Serum) instead of "Heals" where that is what they do; the click hint says so too.
  - **Base card:** under _Home_, "1 bitten: 1 day left" (the soonest to turn), or nothing.
  - **A visit:** a group member who is Feverish or Critical gets a small warning under their name
    in the group list (`SickWarning`).
  - **Run Summary:** the list is "Their fates" (aria-label "Fates"), including exiles and
    survivors put down.
- Inventories are **displayed** (not stored) in this order
  (`src/ui/sortItems.ts`): firearms, ranged, melee (each by damage, highest
  first), medicine, food (restores both, then hunger only, then thirst only; each
  by amount restored, highest first), vehicles, consumables, materials; ties
  alphabetical. Sorted rows keep their stored `index`, which item actions
  must use.
- Skills are displayed grouped by attribute order, then value (high to low),
  then name, filling each column top to bottom (`src/ui/sortSkills.ts`).

## Look and feel (post-apocalyptic)

All of it is in `src/index.css`, in tokens and a few small rules, so it can be
re-tuned in one place (`src/ui/theme.test.ts` guards that the pieces exist):

- **Heading face:** `--font-display`, a condensed DIN-like system stack
  (Bahnschrift, Arial Narrow, Roboto Condensed…; nothing is downloaded, so it
  works offline), applied to every `h1`–`h4` (page, card and panel titles). To
  use a real stencil or typewriter font later, add an `@font-face` and put it
  first in the stack.
- **Grain and vignette:** `body::before` (fine film grain, 7% opacity) and
  `body::after` (dark vignette) are fixed over the page, never catch clicks, and
  switch off under `prefers-contrast: more`.
- **Worn edges:** the `worn` utility (an inset shadow on a pseudo-element, so it
  never fights a card's own shadow; the element must be positioned) is on the
  header, popup panels, survivor cards, location cards and the base card.
- **Taped note:** the `taped` utility adds a strip of tape across the top
  edge; only the base card has it.
- **Threat red:** the `blood` token is a deeper red for threat surfaces: an
  alerted horde's box (`EncounterSection`), a location card with a horde (blood
  border and glow, and a red "Horde alerted!" message), and an incoming horde
  or raid in the base's events. Text stays `danger`, which reads better.

## Mobile

Phones are a target (the viewport meta is set; `theme-color` matches the page).
Rules so far, to keep when changing the UI:

- **Dialogs fit the visible viewport.** Every dialog is at most
  `calc(100dvh − 1rem)` tall and fills the width minus 1rem up to its max (`dvh`, not `vh`,
  so a phone's address bar doesn't hide the footer), and scrolls inside
  itself: `PopupPanel`'s body scrolls between a fixed header and footer;
  small dialogs (`NewGameDialog`, the end-turn and cancel-build prompts)
  scroll as a whole. The new-game panels (recruit and supplies) are
  `PopupPanel`s, so they fit by construction; candidates and packages stack
  in one column below `md`.
- **Dialogs are centred with insets, not translate.** `fixed inset-2 m-auto
h-fit w-auto max-w-…` keeps them inside the screen whatever the layout
  viewport does; `left-1/2` + `-translate-1/2` drifted off the right edge of a
  phone. `html, body` don't scroll sideways (`overflow-x: hidden`) and
  `main`'s grid is a single `minmax(0, 1fr)` column below `lg`, so one wide
  element can't widen the page.
- **Header on a phone:** the clock and weather are on the first row with the
  game menu (cog) pinned to the far right; the second row is the history line
  with **End turn** at its right (the bottom right of the header). The header is
  sticky (below `lg`), edge to edge with no outer margin or rounded corners, like the footer, so End turn is always in reach. On a phone End turn is smaller and reads "End ⏳" (the full "End turn" is its accessible name, and shows from `sm` up). `html` hides sideways
  overflow and `body` uses `overflow-x: clip` (not `hidden`, which would make
  the body its own scroll container and break the sticky header).
- **Base inventory filter** (`InventoryFilter`, in the base panel above the
  list): chips for **All** and each item type that is stored (Materials,
  Weapons, Food, Medicine, Consumables, Vehicles), each with how many items.
  Pick a type to list only it; pick it again, or All, for everything. A type
  that runs out falls back to All (`effectiveView`, `src/ui/inventoryView.ts`).
  The base panel has a minimum height (`PopupPanel`'s `minHeight`: 40rem, or the
  screen if shorter) so filtering down to a few items doesn't make it jump.
  Display only: stored stacks and their indexes are untouched, so moving items
  works as usual. The panel's Store items… menu uses the same names
  (`CATEGORY_PLURAL`, `labels.ts`) and stays open after a choice, so several categories can be stored in a row; it closes itself once nothing is left to store.
- **Weapon tier colour** (`tierTextClass`, `src/ui/itemLabels.ts`; tokens
  `--color-tier-2` … `--color-tier-5`): a weapon's name is coloured by its
  tier wherever it's listed (item rows in every inventory, the base, a
  location, the caravan; the Workshop's crafting cards; recruits' and
  starting packages' item lists, via `ItemNameList`): Tier 1 as before
  (plain, or the accent colour when clickable), Tier 2 green, Tier 3 blue,
  Tier 4 purple, Tier 5 gold. A clickable tiered name keeps its colour and
  dotted underline. Each colour reads at 5.6:1 or better on every surface.
- **Horde size colour** (`src/ui/zombieTone.ts`, `ZOMBIE_TONE`): the same colour wherever a zombie density is shown, on the location card and in the location panel's header (none blue, few plain, moderate and many yellow, excessive and overwhelming red). Both use `ZombieDensity` (`src/ui/components/locations/`): the revealed density is dotted-underlined, and hovering or focusing it shows the **horde strength** (the horde's starting threat, `hordeThreat`) with its working.
- **Location panel footer:** **Return home** (disabled with the reason while something stops it). While a horde is alerted nobody can leave, so it becomes a blood-red **Commit** that simply closes the panel (like Close; the group's fight or flee choice plays out when the turn ends).
- **Mission slots:** the + in each slot (`AssignSlot`) is top-aligned (`items-start`, 28px) with a label of at least the same height, so the Scout and Visit buttons line up whatever the viewport and however many lines a label wraps to.
- **Header can't be broken:** the clock, the weather badge (on a phone its time left is just the turns and an hourglass, "2 ⏳"; the words, "· 12 hours left", from `sm` up) and the game menu stay on one line on a phone, and the menu never shrinks off screen; **End ⏳** is a single line (`whitespace-nowrap`, doesn't shrink); the history line takes the space left between the log icon and End and truncates with an ellipsis.
- **Base card stats on a phone:** two rows (Survivors and Power; then Storage,
  Parking and Fortification), one row from `sm` up. They're two `<dl>`s in a
  `role="group"` named "Base stats".
- **Desktop (from `lg`): nothing scrolls but the lists.** The page is exactly
  the screen tall (`h-dvh`, no page scroll). The header, the base card (under its
  "Base" title), and the
  "Locations · Week n" and "Survivors / Alive" titles stay put; the location
  cards scroll in their own box under their title, and the survivor list (with
  Fallen under it) scrolls in its own box under its titles
  (`lg:overflow-y-auto`; `MainBoard`, `LocationsPanel`, `SurvivorRoster`). A very
  tall base card (events, construction) takes room from the location list.
- **Two tabs below `lg`** (`MainBoard`, using `useMediaQuery`): on a phone or
  a narrow window the board is two Radix tabs, **Locations** (the base card and
  the weekly locations) and **Survivors (n)**, instead of one long page. The tab
  bar is a **footer fixed to the bottom** of the screen and the **header is
  sticky** at the top (below `lg`), so the board scrolls between them; dialogs
  (z-40/50, against the header's and footer's z-30) cover both while open. The
  board keeps a bottom margin so the last card clears the footer, and the
  footer pads for the phone's home bar (`viewport-fit=cover`). Swipe anywhere on the board: left for the next tab,
  right for the previous (at least 60px, mostly sideways; touches that start
  on a slider, select or text area, or inside a dialog, are ignored). Each tab
  opens scrolled to its top. From `lg` up it's the side-by-side layout, with no
  tabs, as before.
- **Tighter spacing under `sm`:** the page margin, the header, and the panel
  header, body and footer use smaller padding on phones. The header and the
  panel footer wrap instead of overflowing.
- **No fixed widths:** dialogs use `w-auto` with a `max-w-…` (never `w-96` or
  `w-[56rem]`). Heights use `dvh`.
- `e2e/mobile.spec.ts` checks the new-game panels, the new-game dialog and the
  header at 360×640 (run by the developer with `npm run e2e`).

## Free-form text and escaping

React escapes every string it draws, and nothing in the game writes
HTML (`dangerouslySetInnerHTML`, `innerHTML`, `href` from user text are not
used: keep it that way). The real risk is text that _looks_ different from what
it is, so all player text goes through `cleanText()` (`src/sim/text.ts`):
control, zero-width and right-to-left-override characters are removed,
spaces collapsed, text normalised (NFC). It is applied to survivor names, the
base name and seeds (seeds also capped at `MAX_SEED_LENGTH`), so a hidden
character can't make a duplicate or spoofed name. Saves are untrusted too:
`HumanSchema`, `BaseStateSchema` and the save schema refuse names that
aren't already clean or too long, and pictures that aren't an inline PNG data
URL (`isPngDataUrl`, so no links to other sites or script URLs as `<img>`
sources). Picture files must be PNG, JPEG, GIF, WebP, AVIF or BMP (not SVG)
under 20 MB, and are redrawn onto a canvas, so nothing from the file survives
but pixels. Numeric inputs are clamped on every change.
