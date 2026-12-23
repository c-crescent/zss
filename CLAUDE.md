# CLAUDE.md

Turn-based zombie-apocalypse survivor simulator that runs in the browser.
The player manages a group of survivors, their needs and resources, and
defends the base. TypeScript + React + Vite.

Read this file before making changes; keep it up to date when conventions change.

## Game design

The design notes for each system live in `docs/`. **Before changing a system,
read its doc; after changing it, update the doc** (and add a new doc, plus a
line here, for a new system).

- [time-and-seeds.md](docs/time-and-seeds.md): Turns, days and time slots, hours in the UI, seeds and the game menu.
- [humans.md](docs/humans.md): Attributes, skills, occupations, stat max formulas, experience and levels, recruitment, relationships.
- [survival.md](docs/survival.md): Needs each turn, eating, drinking and medicine, deaths, game over.
- [items.md](docs/items.md): Item categories, starting kits, stacks, equipped weapons, repairs, moving items, encumbrance.
- [base.md](docs/base.md): Base storage, Static Defence and fortification, facilities, construction, cooking and Workshop crafting.
- [locations-and-missions.md](docs/locations-and-missions.md): The map and each location's refresh timer, special locations, scouting, missions, vehicles, visits.
- [encounters.md](docs/encounters.md): Looting, alerts, horde fights, teamwork and Luck, other survivors (NPCs).
- [events.md](docs/events.md): Caravans, horde attacks, raids, the Watchtower, trading.
- [narrative.md](docs/narrative.md): Story pop-ups (text in `src/content/narrative.ts`), where each is shown; the ten-day milestones, winning on day 50 and its two endings.
- [story-events.md](docs/story-events.md): Scenes with a choice between the milestones (text in `src/content/storyEvents.ts`): when they come, what answers do, the follow-ups that remember them.
- [guide.md](docs/guide.md): The How to play guide (text in `src/content/guide.ts`): its parts, and keeping it true when a rule changes.
- [weather.md](docs/weather.md): Random weather (rain, heat, cold snaps, storms, fog): when it comes, what it does, the badge by the clock.
- [infection.md](docs/infection.md): Bites, the infection countdown, treatment, turning (exile).
- [traits.md](docs/traits.md): Innate survivor traits (since 0.4.0-beta): the pool of 89, generation, modifiers, UI.
- [balance.md](docs/balance.md): How difficulty is measured: the targets (10% of runs lost by day 14, 80% by day 40), the five play-style bots, what they found, facility worth and what has been tuned. What to change next is in [TODO.md](TODO.md).
- [save-migrations.md](docs/save-migrations.md): Old saves are upgraded, not rejected, when `SAVE_VERSION` goes up (since 0.8.0-beta): the steps, how to bump, sample saves, the load notices.
- [ui-layout.md](docs/ui-layout.md): The Dead ink look, board layout, sheets, scrolling lists, bar colours, inventory and skill display order.

**Keep the player's guide true.** The in-game **How to play** guide
(`src/content/guide.ts`) explains these rules to players. After any change to
a rule, number, facility, item, control or screen, in the same change:

- search `guide.ts` for what it says about it, and correct, add or remove lines;
- add a section for a new system, in the part where a player would look for it;
- check the `description` texts in `src/content/` too: the guide shows those of
  facilities, skills, attributes, horde traits and weather, and
  `NEED_RECOVERY` (`src/ui/labels.ts`), as they are;
- take numbers from the rules (`${...}`), and keep it short and in plain words.

If nothing in the guide is affected, leave it alone. See [guide.md](docs/guide.md).

The order of the turn phases across all systems is set in `resolveTurn`
(`src/sim/turn.ts`).

## Versioning

The game's version is `version` in `package.json` (the only place to change
it). It follows [semantic versioning](https://semver.org/) and starts at
**0.2.0**: while it's `0.x.y` the game is in development and nothing is
promised to stay compatible. From **0.3.0-beta** the game is in **beta**:
versions carry a `-beta` suffix (`0.3.0-beta`, `0.3.1-beta`, ...) until
`1.0.0`.

- **Minor (`0.x.0-beta`):** a new system or a notable feature.
- **Patch (`0.x.y-beta`):** balance numbers, fixes, small UI changes.
- **`1.0.0`:** the first release to real players.

Saves already carry over between versions: see "Change the shape of
`GameState`" below.

Record each change under **Unreleased** in [CHANGELOG.md](CHANGELOG.md), and
rename that section to the new version when the version is bumped. The
changelog is for players (shown in the game menu as **What's new**, parsed by
`src/ui/changelog.ts`): facts only, no advice on how to play; plain words, no ids or numbers from the code, and only
`## ` versions, `### ` sections, `- ` lists, paragraphs and **bold** (bump with `npm version <x.y.z> --no-git-tag-version`). Tagging is
automatic: when a push to `main` changes `version`, the **Tag release**
workflow (`.github/workflows/tag-release.yml`) tags that commit `v<x.y.z>`, so
bump the version in the same push as the release's changes. Don't tag by hand.
The version is shown in the game menu and written into exported run reports
(`gameVersion`). It is separate from `SAVE_VERSION` (`src/sim/save.ts`), which
counts save-format changes and goes up much more often.

## Commands

> **The AI may start the dev server and take screenshots of the running app**
> to check the UI (the restriction was lifted). Start it in the background,
> reuse one already running on 5173 rather than starting a second. **Always
> stop a server you started as soon as you finish testing** (kill its PID, found
> with `ss -ltnp | grep :5173`), and never stop one the developer started.

- `npm run dev`: dev server at http://localhost:5173 (the AI may also start it to check the UI)
- `npm run check`: format check + lint + typecheck + unit tests (the full suite, cheapest first). `npm run build` does not typecheck; CI runs the static checks and the `sim` and `app` test projects as parallel jobs before building.

> **AI: run only the tests relevant to a change** (e.g.
> `npx vitest run src/sim/encounters`), after updating them. Don't run the
> full suite (`npm test`, `npm run check`) unless the developer asks; they
> run it themselves.

- `npm test` / `npm run test:watch`: Vitest unit tests
- `npm run test:sim` / `npm run test:app`: one Vitest project. `sim` is
  `src/sim` + `src/content` (Node, shared workers, ~6s); `app` is UI, store and
  persistence (isolated per file via the `vmThreads` pool, jsdom where a file asks for it).
- `npm run test:changed`: only tests affected by uncommitted changes.
- Typecheck, lint and Prettier cache their results in `node_modules/.cache`,
  so repeat runs only redo changed files.
- `npm run balance -- --seeds 300 --prefix BAL`: plays whole runs with one play-style bot (`--bot risky`, `balanced`, `conservative`, `trader` or `recruiter`; one starting package with `--package <id>`; `--threads 2` to leave cores free) in worker threads and prints the survival report against the targets in [balance.md](docs/balance.md) (~10 s). Not part of `npm test`.
- `npm run save-sample`: writes the sample save for the current `SAVE_VERSION` after a format change (it says so when none is needed; ~30 s). See [save-migrations.md](docs/save-migrations.md).
- `npm run e2e`: Playwright browser tests. They start and stop their own throwaway
  server on port 5174 and never touch the dev server on 5173. **AI: don't run
  them unless the developer asks** (update them when needed, but leave running
  them to the developer).
- `npm run format`: apply Prettier

## Architecture: four layers, one direction

```
src/content/      Static game data (survivor traits, items, horde traits, ...). Plain objects, no logic.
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
  called from `resolveTurn` in `turn.ts`, in a fixed, readable order.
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

**Add game content** (an item, survivor trait, horde trait): define it as a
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
a phase function called from `resolveTurn` in `turn.ts`, and test it over many
turns. Export what the UI needs from `src/sim/index.ts`.

**Add player actions (orders):** orders are arguments of `resolveTurn` (mission
`orders`, fight `tactics`, `rests`). Follow those: define the type in `src/sim`,
pass it into `resolveTurn`, and keep queued orders in the store until the
player ends the turn.

**Change the shape of `GameState`, or what a new run starts with:** bump
`SAVE_VERSION` in `src/sim/save.ts` (and update `GameStateSchema` if the shape
changed). This matters even when the shape is unchanged: otherwise the
developer's old autosave keeps loading and a generation change looks broken.
**Every bump also adds a migration to `MIGRATIONS` (`src/sim/migrations.ts`) in the same commit**, so
testers keep their runs: a step that leaves the data as it is when only new
runs change, or a function that upgrades the old JSON when the shape changed.
See "Bumping `SAVE_VERSION`" in [save-migrations.md](docs/save-migrations.md)
for the steps (a format change also needs a test and `npm run save-sample`).

## Testing conventions

- Tests sit next to the code: `foo.ts` → `foo.test.ts`.
- Sim tests run in Node and share workers across files (`isolate: false` in
  `vite.config.ts`), so they must not rely on module-level state or `vi.mock`.
  Test behaviour over many turns too, not just one step
  (e.g. play 50 turns and check determinism or invariants).
- Keep sim tests fast: when many tests read the same expensive generated data
  (a year of events, hundreds of seeds' locations or survivors), build it once
  in a module-level cache (see `yearOf` in `src/sim/events/testing.ts`, `sharedGame` in `src/sim/testing.ts` for a seed's starting game, and the run cache in `src/sim/harness/harness.test.ts`)
  instead of in every test; only do that for tests that don't change it, and
  keep determinism tests calling the generator directly.
- **No repeated tests.** A rule is tested in one file, next to the code that owns
  it (the event schedule in `events/schedule.test.ts`, not again in `events.test.ts`);
  code that shares a function gets one test comparing the two, not a copy of each.
  A rule over a whole list of content is one test that names the ids that break
  it, not `it.each` over every id. Keep `it.each` for cases that behave differently.
- To count how often something happens, play one starting game with different
  dice (`withDiceOf(sharedGame('X'), seed)` in `src/sim/testing.ts`) rather than
  generating a new game each time.
- Helpers shared by UI tests (e.g. `endTurn`) live in `src/ui/testing.ts`; add to it rather than copying a helper into a second test file.
- UI tests need `// @vitest-environment jsdom` on the first line, plus
  `import 'fake-indexeddb/auto'` if the code touches saves.
- Query UI by role and visible text first; use `data-testid` only for values
  that have no good accessible name.
- `vitest/globals` is enabled: `describe`/`it`/`expect` need no import.

## Style

- Strict TypeScript, including `noUncheckedIndexedAccess`. Don't silence errors
  with `any`, `!` or `@ts-ignore`; fix the types.
- Use `import type` for type-only imports (lint enforces this).
- **Dark mode only**, in the "Dead ink" look (an inked horror comic: black, bone
  and one red; see [ui-layout.md](docs/ui-layout.md) for what each colour means).
  All colours are tokens in `@theme` in `src/index.css` (`bg-surface`, `bg-panel`,
  `bg-raised`, `border-line`, `border-hair`, `border-home`, `text-ink`, `text-muted`, `text-faint`, `text-accent`,
  `text-success`, `text-warn`, `text-rest`, `text-danger`, `bg-blood`, `bg-slot-*`, `bg-scrim`,
  `text-tier-*`, `border-special`, `text-infection`/`bg-infection`). Never use raw colours or Tailwind's
  stock palette (`blue-500`, `white`) in components; add a token instead. Text on
  an accent background uses `text-accent-ink`.
- Tailwind only finds complete class names in the source. Never build them by
  concatenation (`bg-slot-${slot}`); use a lookup map (see `TimeCounter.tsx`).
- Build accessible primitives (dialogs, tooltips, menus) on Radix UI. Use
  `PopupPanel` and `SheetSection` for sheets, `AskDialog` for questions, and the
  shared utilities in `src/index.css` (`btn`, `menu`, `tag`, `rows`, ...).
- **Anything that scrolls uses `ScrollArea`** (drawn scrollbar, arrows at edges with
  more past them, text never faded), with one scrolling part per sheet.
- Pictures and icons are SVG components in `src/ui/art/`, not emoji.
- **Cursors match what an element does:** a base rule in `src/index.css`
  gives every clickable kind (buttons, menu items, tabs, radios, sliders)
  a pointer and anything disabled "not allowed"; tooltips-only text uses
  `cursor-help`. Use real buttons for clickables so they're covered.
- Small components, one per file in `src/ui/components/`. Player-facing names
  for game ids (e.g. `'night'` → "Night") live in `src/ui/labels.ts`.
- Comments explain _why_. Every module starts with a short note on what it owns
  where that isn't obvious.
