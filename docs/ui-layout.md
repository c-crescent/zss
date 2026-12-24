# UI layout and display

How the game looks, how the board is laid out, and how lists, bars and skills
are shown.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

## The look: Dead ink

An inked horror comic: black pages, bone paper, one red. Every colour, font
and shared shape is in `src/index.css` (`src/ui/theme.test.ts` guards that the
pieces exist; `src/ui/colors.test.ts` that components use tokens only).

- **What colours mean, everywhere:** **bone** does something or is picked
  (buttons, captions, frames); **red** is danger, ends the turn or can't be
  undone; **amber** is home, in progress or running low; **green** is infection
  (toxic, `infection`) or good news (softer, `success`). A colour never says
  something on its own: there are always words or a picture as well.
- **Type:** Anton for headings, captions and buttons (`--font-display`), Barlow
  Semi Condensed for everything that is read. Both are served with the game
  (`public/fonts`, SIL Open Font License), so it works offline. Nothing is
  smaller than 14px (`--text-xs`).
- **Shapes:** square corners, 3px bone frames, slanted bone captions over a
  picture. Shared utilities: `btn` (with `btn-line` quiet, `btn-red`,
  `btn-redline`, `btn-sm`, `btn-icon`), `caption`, `section-head`, `rows`, `tag`,
  `chip`, `field`, `menu`, `menu-item`.
- **Pictures** are drawn in code as SVG (`src/ui/art/`): each kind of place
  (`PlaceArt`, with as many dead at the door as the scouted density says), each
  facility (`FacilityArt`), each weapon (`WeaponEmblem`), the scenes at the top
  of sheets (`scenes.tsx`) and the icons (`Icon`). Their own colours are the
  `--art-*` variables. They carry nothing the words don't.
- **Heartbeats:** each survivor's card and sheet has a running heartbeat
  (`Heartbeat`, worked out in `src/ui/heartbeat.ts`). Stress, a bite, low health
  and fighting quicken it; resting slows it; an infected heart stumbles. It's
  only a picture: no rule reads it.
- **Motion** is slow and small (swaying dead, sparks, light), and stops under
  `prefers-reduced-motion`.

## Lists that scroll

Every list that can outgrow its space scrolls in a `ScrollArea`, so a long one
can always be read:

- the **scrollbar is always drawn**, not only while scrolling;
- an edge with more past it shows an **arrow**; the one below has a strip of its own, so it never covers a row. Text is never faded or shaded;
- section titles (`section-head`, through `SheetSection`) **stay at the top** while
  their rows pass under them;
- rows are separated by a rule, and a row's numbers line up at its end;
- **one scrolling part per sheet**, never a list that scrolls inside another (a survivor's sheet
  on a wide screen has three side by side, one per column, and the base's has two);
- it can be scrolled by wheel (a sideways strip takes the wheel as sideways),
  touch, or the arrow keys once focused.

Don't put `overflow-y-auto` on a list yourself.

## The board

The page is exactly the screen tall and never scrolls: the header, the
locations and the crew share it (`.app`), on every kind of screen. There are no
tabs; each of the two lists scrolls by itself.

- **Header:** day and time (`TimeCounter`, with the day's four slots ticking along
  its foot, and a **Won** stamp on its corner once the run is won), the weather, the history button with the latest event (from `xl`), **How to play** (`GuideButton`, see [guide.md](guide.md)), the game menu and **End turn**. End turn is always red, and while anyone
  would be idle it says how many (it asks first, unless Auto-Rest is on). Once
  the run is over, a **Game over** button takes its place. The game's name (`GameLogo`) is in the exact middle: the two sides
  are equal columns. An upright phone's header is full, so there it has a line of its own on top, with the weather (up to 500px) and How to play (up to 420px) on either side of it.
  The material counts are in the header from 920px up, and always in the base's sheet.
- **Locations** (`LocationsPanel`) are the panels of one comic page. Order
  (display only): a place with a fight on, then active ones (a mission is going to,
  at or coming back from them), then those with something left before those picked clean
  (`isDepleted`), then closest, then by name. The first is the large panel;
  `panelSpan` widens the last few so every row is full. A panel shows the place, its name and
  distance, **one line** about what matters now (the fight, who is on the way and
  when they arrive, the zombies and any signs of survivors once scouted, else
  its resources), and **Scout** and **Visit** along its foot (`AssignAct`; with a
  mouse they slide up on hover; on touch a tap opens the sheet, which has both). In its last day it also says when it goes.
  Its frame (`BORDER` in `LocationCard.tsx`) is bone, red while a horde is loose,
  amber while a group is out there, violet for a special location and dull once
  nothing is left. Everything else is in its sheet, opened by clicking it.
- **The crew** (`SurvivorRoster`): the base, then everyone alive, then **Fallen (n)**
  once someone has died (opens the list of the dead). A survivor's card
  (`SurvivorCard`) has their weapon or picture on the colour of the state they're
  in, name (amber when too loaded to travel), heartbeat, what they're doing (or the
  infection's stage and time left), the name of their equipped weapon in its tier colour
  with its durability at the end of the line (`CardWeapon`; "Bare fists" without one), and health, stamina, hunger and thirst.
  **Rest** is beside the name; health, hunger and thirst are buttons (`QuickStats`:
  medicine, "Eat until full", "Drink until full", see survival.md), disabled with
  the reason as the tooltip. The card's button fills it from behind and the
  content sits on top with `pointer-events-none`, so those controls turn clicks
  back on. Load, stress and trauma are in the sheet.
- **The base's tile** (`BaseCard`) says the one thing about the base that matters
  most now (`baseNews`): a threat on its way (red), someone at the gate, a caravan,
  work that needs a builder, work going on, or "All quiet".
- There is **no drag and drop**: survivors are sent by clicking Scout or Visit
  and picking from a list, which shows the health and stamina they'd leave with.

Layouts (media queries in `src/index.css`; components ask `useMediaQuery` only when
they need different markup):

| Screen                           | Locations               | Crew                                  |
| -------------------------------- | ----------------------- | ------------------------------------- |
| Desktop and tablet, 900px and up | four or five columns    | a strip along the bottom, full cards  |
| Upright, under 900px             | two columns             | a strip along the bottom, small cards |
| Held sideways, up to 520px tall  | a strip pushed sideways | a column down the left, small cards   |

A small card is the first name and the one stat in the worst shape. `short:` is
the Tailwind variant for a phone held sideways.

## Tips

- A **tip** (`Tip`) explains a word, a number or a button. It shows on hover and
  on keyboard focus; by **touch**:
  - a tap on words or a number opens it, and the next tap anywhere closes it
    (a tap beside a sheet then only closes the tip, not the sheet: `PopupPanel`);
  - a tap on a **disabled** button says why it is;
  - a button that works does its job on a tap, and shows its tip when held for
    half a second (`HOLD_MS`), without being pressed.
- A button that can be disabled goes in a `ButtonTip`, whose span gets the hover,
  focus and touch that a disabled button doesn't. One that opens a menu or a
  `MovePopover` can't have it between the trigger and the button: use it only
  while disabled (see `AssignAct`).
- **Don't use `title=` for anything the player needs**: touch screens never show
  it. It's only for what is already clear, or said elsewhere (a colour tag's name).
- An **item a survivor can use** is one click with a mouse. A tap opens its details
  first (`ItemPanel`), with the button that uses it.
- Small things to tap (a trait, an item's name) take `tap-more`: a finger gets a
  little room around them.
- Write tips for both: say what happens ("Eat one: +25 hunger."), not "click to".

## Sheets and dialogs

- **Sheets** (`PopupPanel`): everything bigger than a question. A picture with the
  title on it, a line that shouts what matters (`shout`), a strip of facts, the
  parts, and a footer with the actions. The footer and the facts stay put; the
  parts scroll together (`alwaysTabs` shows one part at a time on every screen: the guide). On a wide or sideways screen the picture is a column at the
  side. On a phone a long sheet shows **one part at a time**, with `tabs`. A
  sheet takes the focus itself when it opens, so no tooltip pops up.
- **Stories and winning:** a milestone's story (`MilestoneStory`) or a story event
  (`StoryEventDialog`, see [story-events.md](story-events.md)) comes first, then the
  victory screen (`VictoryPanel`, for the winning one), then any level-up panels: one at a time
  (see [narrative.md](narrative.md)).
- **Questions** (`AskDialog`): one question and its answers, quiet one first.
  `danger` is for what can't be undone.
- All fit the visible screen (`dvh`, so a phone's address bar doesn't hide the
  footer), have no fixed width, and cover the board while open.
- **The base's sheet** (`BasePanel`): Jobs (cooking, workshop, training), Rooms (each facility
  as a room, work going on under amber tape, and the free spaces, which open Build) and
  Storage. It is the `band` variant of the sheet: on a wide screen the house is in a band along the
  top, with the facts in a strip under it, then two columns that each scroll by themselves. The left
  one has who or what is at the gate, then Jobs, then Rooms; the wider right one is all Storage,
  two items across from 1200px. A phone keeps the usual drawing and a tab for each (the gate is
  under Rooms). The footer has the materials
  (`MaterialCounts`: total from `materialBreakdown()`, the split between storage and
  carried on hover), Rename, Store items… and Build…. Cooking asks for a Kitchen
  until one is built; then a Cook, one or two ingredients, the chances of a
  Fine or Excellent meal, and Cook.
- **A location's sheet**: `LocationOverview` while nobody is there, `LocationPanel` while a group
  is (who or what they've met, the items, the group with their loads, what happened).
  **Return home** is in the footer (disabled with the reason while something stops
  it). While a horde is alerted nobody can leave, so it becomes a red **Commit**
  that only closes the sheet: the group's choice plays out when the turn ends.
  Anyone a full blow could kill is named there (`mightDie`, see
  [encounters.md](encounters.md)).
- **A survivor's sheet** (`SurvivorPanel`): Condition, Skills, Carrying and People. It is the
  `profile` variant of the sheet: a slim band along the top has their name, heartbeat and
  rate beside it, and what they're doing; the facts (level, XP, load, weapon) are a strip
  under it. On a wide screen there are three columns, each scrolling by itself: Attributes and Skills in
  the left one, Condition and Traits in the middle, Carrying and People on the right. Upright
  phones have the same band; held sideways, the drawing keeps its column at the side,
  with the weapon in it.
  It is also the level-up sheet: unspent points come first (at the top of the left column, or a tab of their own on a phone). The footer has ‹ ›
  to step between survivors (also the Left and Right keys, wrapping round;
  off during a level-up queue, and ignored in fields, sliders and menus or
  under another dialog), Customise, Rename and Exile.
- **Renaming** (`RenameSurvivor`, `RenameBase`): the button in the footer swaps the
  footer for a form with a character count and the reason a name is refused.
- **Exiling a survivor:** the survivor sheet's footer has an **Exile** button
  (`ExileSurvivor`, red outline), disabled with the reason in a tooltip for
  the last survivor and once the game is over. It asks first in an `AskDialog`
  ("Exile {name}?"): they leave for good, their belongings stay where they are,
  it can't be undone, and it names who will be shaken and by how much
  (`exileGrief`), or says nobody else was close. Confirming exiles them and
  closes the panel (the next queued level-up survivor, if any, opens).
- **Colour tags and pictures** (`ColourTagPicker`, "Customise survivor", in the
  survivor's sheet): one of 20 colours, or **No tag**. The chevron (`ColourTag`) then leads the
  name wherever survivors are picked or shown (`SurvivorName`, their card).
  Colours are `--color-tag-*` tokens; class lookup in `src/ui/colourTagClass.ts`.
  The same popover holds their **picture** (see [humans.md](humans.md)): saved
  ones to reuse, **Choose picture…** (a local image, shrunk to 32×32) and
  **No picture**. A picture replaces the chevron, never both (the tag is kept, and
  shows again once the picture is cleared), and takes the weapon's place on
  the card. The × on a saved picture deletes it from the library, for every
  survivor using it.
- **Turn banner:** `TurnBanner` drops in from the top for 3 seconds when the clock advances by one turn (not on load or new game); no motion with reduced-motion.
- **Survivor pickers** (the Scout and Visit menus, a construction's builder, the crafter,
  the trainee): `sortForJob()` (`src/sim/jobs.ts`) lists **free** survivors
  first (`isFree`: idle at the base, not set up for a mission and not ordered to rest this turn; a survivor ordered to rest is marked (resting), and picking them cancels the rest),
  and, if the job uses a skill, the highest skill first (builder:
  Engineering; a mission kind can name one in
  `MissionKindDef.skill`: scouting uses Awareness); ties keep the roster order. A survivor
  who isn't free is marked (busy) (`BusyMark`, or `busyWord` in a native select) but
  can still be picked as an **override**: the store takes them off what they
  were doing first (`takeOffJobs`: builder, crafter or trainee; a mission order
  is moved as before), then runs the usual checks. Survivors away on a
  mission aren't offered (they can't be reached). The base's own `can…`
  checks stay strict (they refuse someone busy); only the store's actions
  `assign`, `setBuilder`, `startCrafting` and `setTrainee` free them first. The Cook picker lists everyone
  at the base by Cooking and marks nobody busy: cooking takes no time.
- **Base inventory filter** (`InventoryFilter`, in the base panel above the
  list): chips for **All** and each item type that is stored (Materials,
  Weapons, Food, Medicine, Consumables, Vehicles), each with how many items.
  Pick a type to list only it; pick it again, or All, for everything. A type
  that runs out falls back to All (`effectiveView`, `src/ui/inventoryView.ts`).
  The base's sheet is always full height (`tall`), so filtering down to a few items
  doesn't make it jump.
  Display only: stored stacks and their indexes are untouched, so moving items
  works as usual. The panel's Store items… menu uses the same names
  (`CATEGORY_PLURAL`, `labels.ts`) and stays open after a choice, so several categories can be stored in a row; it closes itself once nothing is left to store.

## Bars, colours and order

- Bars and numbers turn amber at 50% or less and red at 20% or less (`src/ui/barTone.ts`);
  a load turns amber from 80% and red once over (`loadTone`).
- **Weapon tier colour** (`tierTextClass`, `src/ui/itemLabels.ts`; tokens
  `--color-tier-2` … `--color-tier-5`): a weapon's name is coloured by its tier
  wherever it's listed: Tier 1 plain, Tier 2 green, Tier 3 blue, Tier 4 purple,
  Tier 5 gold. Each reads at 5.6:1 or better on every surface.
- **Horde size colour** (`src/ui/zombieTone.ts`): the same wherever a zombie density
  is a fact in a sheet (`ZombieDensity`); hovering it shows the horde's strength
  (`hordeThreat`) with its working.
- **Infection** ([infection.md](infection.md)), shown only while a survivor is infected:
  - On their card: the stage, whether it's paused, and the time left, in green, with a
    stumbling heartbeat.
  - In their sheet: an **Infection** section (`InfectionSection`) with where the bite
    is, the **infection bar** (`InfectionBar`) and **Clean wound**, **Amputate** and **Put
    down**. Why one is disabled is written out below. Amputate and Put down ask
    first, with the price, the odds and who will be shaken. Antibiotics and the Serum
    are used from what they carry.
  - The bar counts up (empty at the bite, full at turning), with ticks at a third and
    two thirds, and is exempt from `barTone`: it is never amber or red. Urgency is in
    the **stage chip** (`InfectionChip`), in words. Paused by Antibiotics it is striped
    and says so. Wording is in `src/ui/infectionText.ts`.
  - Medicine tooltips say "Treats infection" or "Cures infection" where that is what
    they do. On a visit a Feverish or Critical member has a warning under their name
    (`SickWarning`). The run's summary counts exiles and those put down.
- Inventories are **displayed** (not stored) in this order
  (`src/ui/sortItems.ts`): firearms, ranged, melee (each by damage, highest
  first), medicine, food (restores both, then hunger only, then thirst only; each
  by amount restored, highest first), vehicles, consumables, materials; ties
  alphabetical. Sorted rows keep their stored `index`, which item actions
  must use.
- Skills are displayed grouped by attribute order, then value (high to low),
  then name, filling each column top to bottom (`src/ui/sortSkills.ts`).

## Phones

- Anything tapped is at least 44px on a touch screen (`pointer: coarse`).
- Nothing scrolls the page sideways. `theme-color` matches the page.
- Columns that can hold long words are `minmax(0, …)`, so one can't widen its sheet.
- `e2e/mobile.spec.ts` checks the new-game sheets, the new-game dialog, the
  header and the board at 360×640 (run by the developer with `npm run e2e`).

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
